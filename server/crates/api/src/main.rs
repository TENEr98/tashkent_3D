//! `api --pieces ./pieces`: gives out what the worker has prepared.

mod routes;

use std::{net::SocketAddr, path::PathBuf, sync::Arc};

use anyhow::Context;
use axum::http::HeaderValue;
use clap::Parser;
use infrastructure::LibraryFolder;
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[derive(Parser)]
#[command(about = "Раздаёт готовые куски города")]
struct Args {
    /// Папка с готовыми кусками, которую наполняет worker.
    #[arg(long, env = "PIECES")]
    pieces: PathBuf,
    /// Где слушать. Наружу его открывает тот, кто стоит перед ним, например Caddy.
    #[arg(long, env = "LISTEN", default_value = "127.0.0.1:8787")]
    listen: SocketAddr,
    /// Сайты, страницам которых можно спрашивать, через запятую: https://город.uz
    #[arg(long, env = "ORIGINS", value_delimiter = ',')]
    origins: Vec<HeaderValue>,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt().with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into())).init();
    let Args { pieces, listen, origins } = Args::parse();
    let library = LibraryFolder::open(&pieces).with_context(|| format!("нет папки с кусками {}: сначала запусти worker", pieces.display()))?;
    let listener = TcpListener::bind(listen).await.with_context(|| format!("не получилось слушать {listen}"))?;
    tracing::info!(%listen, pieces = %pieces.display(), "ready");
    axum::serve(listener, routes::routes(Arc::new(library), origins)).with_graceful_shutdown(asked_to_stop()).await?;
    Ok(())
}

/// Ctrl+C, or the system that runs it asks politely: what has been begun is finished first.
async fn asked_to_stop() {
    let typed = async { tokio::signal::ctrl_c().await.ok(); };
    #[cfg(unix)]
    let told = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => { signal.recv().await; }
            Err(_) => std::future::pending().await,
        }
    };
    #[cfg(not(unix))]
    let told = std::future::pending::<()>();
    tokio::select! { () = typed => {}, () = told => {} }
}
