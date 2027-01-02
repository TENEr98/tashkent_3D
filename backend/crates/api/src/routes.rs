//! What can be asked for. Nothing is worked out while somebody waits: every answer is a file the worker has made beforehand.

use std::{sync::Arc, time::Duration};

use application::{FORMAT, Library, Manifest, Packing, PieceName, PortError, Wish, choose};
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, Method, StatusCode, header},
    response::{IntoResponse, Redirect, Response},
    routing::get,
};
use domain::{Device, RegionId};
use serde::{Deserialize, Serialize};
use tower_http::{cors::CorsLayer, set_header::SetResponseHeaderLayer, timeout::TimeoutLayer, trace::TraceLayer};

type Shelf = Arc<dyn Library>;

/// `origins`: the sites whose pages may ask, as browsers name them.
pub fn routes(library: Shelf, origins: Vec<HeaderValue>) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/v1/manifest.json", get(manifest))
        .route("/v1/pieces/{name}", get(piece))
        .route("/v1/regions/{region}", get(region))
        .with_state(library)
        .layer(CorsLayer::new().allow_origin(origins).allow_methods([Method::GET]))
        .layer(SetResponseHeaderLayer::overriding(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")))
        .layer(TimeoutLayer::with_status_code(StatusCode::REQUEST_TIMEOUT, Duration::from_secs(10)))
        .layer(TraceLayer::new_for_http())
}

/// What went wrong, as it is told outside: the details stay in the journal.
struct Trouble(StatusCode, &'static str);
impl From<PortError> for Trouble {
    fn from(error: PortError) -> Self {
        match error {
            PortError::Missing(_) => Self(StatusCode::NOT_FOUND, "there is no such thing"),
            PortError::Failed { .. } => {
                tracing::error!(%error, "a file could not be read");
                Self(StatusCode::INTERNAL_SERVER_ERROR, "something broke on our side")
            }
        }
    }
}
impl IntoResponse for Trouble {
    fn into_response(self) -> Response { (self.0, [(header::CACHE_CONTROL, "no-store")], self.1).into_response() }
}

/// Files are read beside the threads that talk to the network.
async fn read<T: Send + 'static>(library: Shelf, work: impl FnOnce(&dyn Library) -> Result<T, PortError> + Send + 'static) -> Result<T, Trouble> {
    match tokio::task::spawn_blocking(move || work(library.as_ref())).await {
        Ok(result) => Ok(result?),
        Err(error) => Err(PortError::failed("reading", error).into()),
    }
}
fn list(library: &dyn Library) -> Result<Manifest, PortError> {
    serde_json::from_slice(&library.manifest()?).map_err(|e| PortError::failed("the list of pieces", e))
}

#[derive(Serialize)]
struct Health { status: &'static str, format: u32, regions: usize }
/// Ready only when there is something to give, in the format this program knows.
async fn health(State(library): State<Shelf>) -> Response {
    match read(library, list).await {
        Ok(list) if list.format == FORMAT && !list.regions.is_empty() => Json(Health { status: "ok", format: list.format, regions: list.regions.len() }).into_response(),
        Ok(list) => (StatusCode::SERVICE_UNAVAILABLE, Json(Health { status: "the pieces are of another format, or there are none", format: list.format, regions: list.regions.len() })).into_response(),
        Err(_) => (StatusCode::SERVICE_UNAVAILABLE, Json(Health { status: "there are no pieces yet", format: FORMAT, regions: 0 })).into_response(),
    }
}

const JSON: HeaderValue = HeaderValue::from_static("application/json");
async fn manifest(State(library): State<Shelf>) -> Result<Response, Trouble> {
    let bytes = read(library, |l| l.manifest()).await?;
    Ok(([(header::CONTENT_TYPE, JSON), (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=60"))], bytes).into_response())
}

/// The name follows from what is inside, so a browser may keep it for ever.
async fn piece(State(library): State<Shelf>, Path(name): Path<String>, headers: HeaderMap) -> Result<Response, Trouble> {
    let name: PieceName = name.parse().map_err(|_| Trouble(StatusCode::NOT_FOUND, "there is no such thing"))?;
    let packing = if takes_brotli(&headers) { Packing::Brotli } else { Packing::Plain };
    let bytes = read(library, move |l| l.piece(&name, packing)).await?;
    let mut answer = ([(header::CONTENT_TYPE, JSON), (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=31536000, immutable")), (header::VARY, HeaderValue::from_static("accept-encoding"))], bytes).into_response();
    if packing == Packing::Brotli { answer.headers_mut().insert(header::CONTENT_ENCODING, HeaderValue::from_static("br")); }
    Ok(answer)
}
/// `br;q=0` says that it is not wanted.
fn takes_brotli(headers: &HeaderMap) -> bool {
    let name: HeaderName = header::ACCEPT_ENCODING;
    headers.get_all(name).iter().filter_map(|v| v.to_str().ok()).flat_map(|v| v.split(',')).any(|one| {
        let (kind, rest) = one.split_once(';').unwrap_or((one, ""));
        kind.trim() == "br" && !matches!(rest.trim().strip_prefix("q=").and_then(|q| q.parse::<f32>().ok()), Some(q) if q <= 0.0)
    })
}

#[derive(Deserialize)]
struct Asked {
    #[serde(default)]
    device: Kind,
    /// Metres from the visitor to the region.
    #[serde(default)]
    away: f64,
}
#[derive(Clone, Copy, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Kind { Phone, #[default] Computer }
impl From<Kind> for Device {
    fn from(kind: Kind) -> Self { match kind { Kind::Phone => Self::Phone, Kind::Computer => Self::Computer } }
}
/// For those who do not want to read the list: the piece of a region that suits the device and the distance.
async fn region(State(library): State<Shelf>, Path(region): Path<String>, Query(Asked { device, away }): Query<Asked>) -> Result<Response, Trouble> {
    let missing = || Trouble(StatusCode::NOT_FOUND, "there is no such region");
    let region: RegionId = region.parse().map_err(|_| missing())?;
    let list = read(library, list).await?;
    let (_, piece) = choose(&list, Wish { region, device: device.into(), away: if away.is_finite() { away } else { 0.0 } }).ok_or_else(missing)?;
    Ok(([(header::CACHE_CONTROL, "public, max-age=60")], Redirect::temporary(&format!("/v1/pieces/{}", piece.name))).into_response())
}

#[cfg(test)]
mod tests {
    use application::Piece;
    use axum::{body::Body, http::Request};
    use domain::Level;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    use super::*;

    const NEAR: &str = "0_0.near.aaaaaaaaaaaa.json";
    const MIDDLE: &str = "0_0.middle.bbbbbbbbbbbb.json";
    /// A shelf in memory: a whole piece for near by and a light one.
    struct Memory { format: u32 }
    impl Library for Memory {
        fn manifest(&self) -> Result<Vec<u8>, PortError> {
            let mut list = Manifest { format: self.format, ..Manifest::default() };
            for (level, name) in [(Level::Near, NEAR), (Level::Middle, MIDDLE)] { list.add(RegionId { col: 0, row: 0 }, level, Piece { name: name.into(), plain: 2, packed: 1 }); }
            serde_json::to_vec(&list).map_err(|e| PortError::failed("list", e))
        }
        fn piece(&self, name: &PieceName, packing: Packing) -> Result<Vec<u8>, PortError> {
            if name.as_str() != NEAR { return Err(PortError::Missing(name.to_string())); }
            Ok(match packing { Packing::Plain => b"plain".to_vec(), Packing::Brotli => b"pressed".to_vec() })
        }
    }
    async fn ask(format: u32, path: &str, encoding: &str) -> (StatusCode, HeaderMap, String) {
        let request = Request::get(path).header(header::ACCEPT_ENCODING, encoding).header(header::ORIGIN, "https://city.example").body(Body::empty()).expect("a request");
        let answer = routes(Arc::new(Memory { format }), vec![HeaderValue::from_static("https://city.example")]).oneshot(request).await.expect("an answer");
        let (status, headers) = (answer.status(), answer.headers().clone());
        (status, headers, String::from_utf8(answer.into_body().collect().await.expect("a body").to_bytes().to_vec()).expect("text"))
    }

    #[tokio::test]
    async fn a_piece_is_given_pressed_to_who_understands_it_and_may_be_kept_for_ever() {
        let (status, headers, body) = ask(FORMAT, &format!("/v1/pieces/{NEAR}"), "gzip, br").await;
        assert_eq!((status, body.as_str()), (StatusCode::OK, "pressed"));
        assert_eq!(headers[header::CONTENT_ENCODING], "br");
        assert!(headers[header::CACHE_CONTROL].to_str().is_ok_and(|v| v.contains("immutable")));
        assert_eq!(headers[header::ACCESS_CONTROL_ALLOW_ORIGIN], "https://city.example");
        for encoding in ["gzip", "br;q=0", ""] {
            let (_, headers, body) = ask(FORMAT, &format!("/v1/pieces/{NEAR}"), encoding).await;
            assert_eq!(body, "plain", "{encoding}");
            assert!(!headers.contains_key(header::CONTENT_ENCODING));
        }
    }
    #[tokio::test]
    async fn nothing_but_pieces_can_be_taken() {
        for path in [format!("/v1/pieces/{MIDDLE}"), "/v1/pieces/manifest.json".into(), "/v1/pieces/..%2F..%2Fetc%2Fpasswd".into(), "/v1/regions/7_7".into(), "/v1/regions/x".into(), "/".into()] {
            let (status, headers, _) = ask(FORMAT, &path, "br").await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{path}");
            assert!(headers.get(header::CACHE_CONTROL).is_none_or(|v| v == "no-store"), "{path}");
        }
    }
    #[tokio::test]
    async fn a_phone_is_sent_to_a_lighter_piece_from_afar() {
        for (query, name) in [("", NEAR), ("?device=phone", NEAR), ("?device=phone&away=3000", MIDDLE), ("?device=computer&away=3000", NEAR)] {
            let (status, headers, _) = ask(FORMAT, &format!("/v1/regions/0_0{query}"), "br").await;
            assert_eq!(status, StatusCode::TEMPORARY_REDIRECT, "{query}");
            assert_eq!(headers[header::LOCATION], format!("/v1/pieces/{name}").as_str(), "{query}");
        }
        assert_eq!(ask(FORMAT, "/v1/regions/0_0?device=toaster", "br").await.0, StatusCode::BAD_REQUEST);
    }
    #[tokio::test]
    async fn it_is_healthy_only_with_pieces_it_understands() {
        assert_eq!(ask(FORMAT, "/health", "").await.0, StatusCode::OK);
        assert_eq!(ask(FORMAT + 1, "/health", "").await.0, StatusCode::SERVICE_UNAVAILABLE);
    }
}
