use boxcars::{HeaderProp, ParserBuilder, Replay};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ReplayWorkerError {
    #[error("failed to parse .replay binary via boxcars: {0}")]
    ParseFailed(String),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReplayHeaderSummary {
    pub match_guid: Option<String>,
    pub team0_score: i32,
    pub team1_score: i32,
    pub map_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct NetworkFrameSummary {
    pub frame_count: usize,
    pub team0_goal_events: i32,
    pub team1_goal_events: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum VerificationOutcome {
    Valid,
    ForgerySuspected { reason: String },
    InvalidMatch { reason: String },
}

/// Computes SHA-256 fingerprint of raw `.replay` bytes for deduplication and evidence custody.
pub fn compute_sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

/// Parses a `.replay` payload with `boxcars` including network frames (EAC-safe, server-side).
pub fn parse_replay_bytes(bytes: &[u8]) -> Result<Replay, ReplayWorkerError> {
    ParserBuilder::new(bytes)
        .must_parse_network_data()
        .parse()
        .map_err(|err| ReplayWorkerError::ParseFailed(err.to_string()))
}

/// Extracts key header properties (`MatchGuid`, `Team0Score`, `Team1Score`, `MapName`).
pub fn extract_header_summary(replay: &Replay) -> ReplayHeaderSummary {
    let mut match_guid = None;
    let mut team0_score = 0;
    let mut team1_score = 0;
    let mut map_name = None;

    for (key, prop) in &replay.properties {
        match (key.as_str(), prop) {
            ("MatchGuid", HeaderProp::Str(v)) => match_guid = Some(v.clone()),
            ("Team0Score", HeaderProp::Int(v)) => team0_score = *v,
            ("Team1Score", HeaderProp::Int(v)) => team1_score = *v,
            ("MapName", HeaderProp::Name(v)) | ("MapName", HeaderProp::Str(v)) => {
                map_name = Some(v.clone());
            }
            _ => {}
        }
    }

    ReplayHeaderSummary {
        match_guid,
        team0_score,
        team1_score,
        map_name,
    }
}

/// Cross-checks header scores against 30Hz network frame goal events.
/// Never trusts header scores alone; hex-edited headers trigger `ForgerySuspected`.
pub fn verify_header_against_frames(
    header: &ReplayHeaderSummary,
    frames: &NetworkFrameSummary,
) -> VerificationOutcome {
    if header.match_guid.as_deref().unwrap_or("").trim().is_empty() {
        return VerificationOutcome::InvalidMatch {
            reason: "Missing MatchGuid in replay header".to_string(),
        };
    }

    if frames.frame_count == 0 {
        return VerificationOutcome::InvalidMatch {
            reason: "Replay contains zero network frames".to_string(),
        };
    }

    if header.team0_score != frames.team0_goal_events
        || header.team1_score != frames.team1_goal_events
    {
        return VerificationOutcome::ForgerySuspected {
            reason: format!(
                "Header score ({}-{}) does not match 30Hz network frame goal count ({}-{})",
                header.team0_score,
                header.team1_score,
                frames.team0_goal_events,
                frames.team1_goal_events
            ),
        };
    }

    VerificationOutcome::Valid
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_matching_header_and_network_frame_goals() {
        let header = ReplayHeaderSummary {
            match_guid: Some("GUID-1234-ABCD".to_string()),
            team0_score: 3,
            team1_score: 2,
            map_name: Some("Stadium_P".to_string()),
        };
        let frames = NetworkFrameSummary {
            frame_count: 9_120,
            team0_goal_events: 3,
            team1_goal_events: 2,
        };

        assert_eq!(
            verify_header_against_frames(&header, &frames),
            VerificationOutcome::Valid
        );
    }

    #[test]
    fn flags_hex_edited_header_score_as_forgery() {
        let header = ReplayHeaderSummary {
            match_guid: Some("GUID-1234-ABCD".to_string()),
            team0_score: 5,
            team1_score: 0,
            map_name: Some("Stadium_P".to_string()),
        };
        let frames = NetworkFrameSummary {
            frame_count: 9_000,
            team0_goal_events: 1,
            team1_goal_events: 4,
        };

        let outcome = verify_header_against_frames(&header, &frames);
        assert!(matches!(
            outcome,
            VerificationOutcome::ForgerySuspected { .. }
        ));
    }

    #[test]
    fn rejects_invalid_binary_bytes_without_panicking() {
        let result = parse_replay_bytes(b"not-a-valid-replay-file");
        assert!(matches!(result, Err(ReplayWorkerError::ParseFailed(_))));
    }

    #[test]
    fn computes_deterministic_sha256_hex() {
        let digest = compute_sha256_hex(b"rlrc-replay");
        assert_eq!(digest.len(), 64);
    }
}
