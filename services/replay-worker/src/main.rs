use rlrc_replay_worker::verifier;
use std::env;
use std::time::Duration;
use tracing::{info, warn};

const DEFAULT_STREAM_KEY: &str = "rlrc:replay:verify";

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "rlrc_replay_worker=info".into()),
        )
        .init();

    let redis_url = env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6379".to_string());
    let stream_key =
        env::var("REPLAY_STREAM_KEY").unwrap_or_else(|_| DEFAULT_STREAM_KEY.to_string());

    info!(
        stream_key = %stream_key,
        "Starting RLRC Rust boxcars deep .replay verification worker (Phase 1.1 skeleton)"
    );

    if env::var("RLRC_WORKER_DRY_RUN").as_deref() == Ok("1") {
        let _ = verifier::compute_sha256_hex(b"dry-run");
        info!("Dry-run mode enabled; exiting cleanly.");
        return;
    }

    match redis::Client::open(redis_url.as_str()) {
        Ok(client) => match client.get_multiplexed_async_connection().await {
            Ok(_conn) => {
                info!(
                    stream_key = %stream_key,
                    "Connected to Redis Streams; awaiting Phase 1.6 R2 fetch & deep frame pipeline"
                );
            }
            Err(err) => {
                warn!(
                    error = %err,
                    "Redis is not reachable right now; waiting for shutdown signal"
                );
            }
        },
        Err(err) => {
            warn!(error = %err, "Invalid REDIS_URL configured");
        }
    }

    tokio::select! {
        _ = tokio::signal::ctrl_c() => {
            info!("Shutdown signal received; stopping replay-worker cleanly.");
        }
        _ = tokio::time::sleep(Duration::from_secs(3600)) => {
            info!("Idle heartbeat elapsed.");
        }
    }
}
