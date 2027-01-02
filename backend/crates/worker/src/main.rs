//! `worker --city ../frontend/public/city --to ./pieces`: prepares the pieces of the city for all devices.

use std::{path::PathBuf, time::Instant};

use anyhow::Context;
use application::prepare;
use clap::Parser;
use infrastructure::{CityFolder, Press, ShelfFolder};

#[derive(Parser)]
#[command(about = "Готовит куски города для телефонов и компьютеров")]
struct Args {
    /// Папка с данными города, frontend/public/city сайта.
    #[arg(long)]
    city: PathBuf,
    /// Куда класть готовые куски.
    #[arg(long)]
    to: PathBuf,
    /// Сила сжатия от 0 до 11.
    #[arg(long, default_value_t = 11, value_parser = clap::value_parser!(u32).range(0..=11))]
    quality: u32,
}

fn main() -> anyhow::Result<()> {
    let args = Args::parse();
    let started = Instant::now();
    let shelf = ShelfFolder::open(&args.to)?;
    let report = prepare(&CityFolder::new(&args.city), &Press { quality: args.quality }, &shelf).with_context(|| format!("не удалось подготовить {}", args.city.display()))?;
    let [near, middle, far] = report.packed.map(|bytes| bytes as f64 / 1e6);
    println!("{} кусков за {:.1} с: рядом {near:.2} МБ, подальше {middle:.2} МБ, на горизонте {far:.2} МБ", report.regions, started.elapsed().as_secs_f64());
    Ok(())
}
