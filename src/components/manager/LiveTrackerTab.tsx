import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Copy,
  ExternalLink,
  Flag,
  Maximize2,
  Music,
  SkipForward,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CompetitionSnapshot, DisplaySettings } from '../../../shared/types';
import { api } from '../../lib/api';
import { christmasSoundtrack } from '../../lib/audio';
import type { ActiveCelebration, ConnectionState } from '../../lib/useLiveState';
import { TvBoard } from '../tv/TvBoard';

interface LiveTrackerTabProps {
  snapshot: CompetitionSnapshot;
  connectionState: ConnectionState;
  lastUpdatedAt: string | null;
  activeCelebration: ActiveCelebration | null;
  onDismissCelebration: () => void;
  highlightedRepIds: string[];
  leadGlowTeamId: string | null;
  onRefresh: () => void;
}

export const LiveTrackerTab: React.FC<LiveTrackerTabProps> = ({
  snapshot,
  connectionState,
  lastUpdatedAt,
  activeCelebration,
  onDismissCelebration,
  highlightedRepIds,
  leadGlowTeamId,
  onRefresh,
}) => {
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [trackTitle, setTrackTitle] = useState(() => christmasSoundtrack.getCurrentTrack().title);

  useEffect(() => {
    return christmasSoundtrack.subscribe(() => {
      setTrackTitle(christmasSoundtrack.getCurrentTrack().title);
    });
  }, []);

  const tvPath = snapshot.mode === 'demo' ? '/tv?mode=demo' : '/tv';
  const fullTvUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${tvPath}` : tvPath;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullTvUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleFullscreen = () => {
    const el = previewRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const updateSetting = async (patch: Partial<DisplaySettings>) => {
    setSaving(true);
    try {
      await api.updateSettings(patch);
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Action Bar */}
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a href={tvPath} target="_blank" rel="noreferrer" className="btn btn-gold">
            <ExternalLink size={16} />
            Open Dedicated TV Link ({tvPath})
          </a>
          <button type="button" className="btn btn-ghost" onClick={handleCopyUrl}>
            <Copy size={16} />
            {copied ? 'Copied TV URL!' : 'Copy TV Link'}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleFullscreen}>
            <Maximize2 size={16} />
            Enter Fullscreen
          </button>
        </div>

        {/* Remote TV Scene & Display Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            disabled={saving}
            className={`btn ${snapshot.settings.tvScene === 'race' ? 'btn-green' : 'btn-ghost'}`}
            onClick={() => updateSetting({ tvScene: 'race', tvSelectedDoor: null })}
          >
            <Flag size={15} />
            TV: Sleigh Race
          </button>
          <button
            type="button"
            disabled={saving}
            className={`btn ${snapshot.settings.tvScene === 'calendar' ? 'btn-green' : 'btn-ghost'}`}
            onClick={() => updateSetting({ tvScene: 'calendar' })}
          >
            <Calendar size={15} />
            TV: Village Calendar
          </button>
          <button
            type="button"
            disabled={saving}
            className={`btn ${snapshot.settings.musicEnabled ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => {
              const next = !snapshot.settings.musicEnabled;
              if (next) christmasSoundtrack.unlockAndResume();
              updateSetting({ musicEnabled: next });
            }}
            title="Play warm holiday music medley on the tracker and office TV (muted by default)"
          >
            <Music size={15} />
            {snapshot.settings.musicEnabled ? `Soundtrack: ${trackTitle}` : 'Soundtrack Off'}
          </button>

          {snapshot.settings.musicEnabled && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => christmasSoundtrack.nextTrack()}
                title="Skip to next Christmas song"
              >
                <SkipForward size={15} />
                Next Song
              </button>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--ice-bright)',
                  padding: '0 6px',
                }}
              >
                <span>Vol</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={snapshot.settings.musicVolume}
                  onChange={(e) => {
                    const vol = Number(e.target.value);
                    christmasSoundtrack.setVolume(vol);
                    updateSetting({ musicVolume: vol });
                  }}
                  style={{ width: 80, accentColor: '#F5C542' }}
                />
              </label>
            </>
          )}

          <button
            type="button"
            disabled={saving}
            className="btn btn-ghost"
            onClick={() => updateSetting({ audioEnabled: !snapshot.settings.audioEnabled })}
            title="Toggle sleigh bells sound effects (muted by default)"
          >
            {snapshot.settings.audioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {snapshot.settings.audioEnabled ? 'Bells On' : 'Bells Muted'}
          </button>
          <button
            type="button"
            disabled={saving}
            className="btn btn-ghost"
            onClick={() => updateSetting({ snowfallEnabled: !snapshot.settings.snowfallEnabled })}
          >
            <Snowflake size={15} />
            {snapshot.settings.snowfallEnabled ? 'Snow On' : 'Snow Off'}
          </button>
          <button
            type="button"
            disabled={saving}
            className="btn btn-ghost"
            onClick={() => updateSetting({ reducedMotion: !snapshot.settings.reducedMotion })}
          >
            <Sparkles size={15} />
            {snapshot.settings.reducedMotion ? 'Reduced Motion' : 'Full Motion'}
          </button>
        </div>
      </div>

      {/* Live Preview Container (supports browser Fullscreen!) */}
      <div ref={previewRef} style={{ width: '100%' }}>
        <TvBoard
          snapshot={snapshot}
          connectionState={connectionState}
          lastUpdatedAt={lastUpdatedAt}
          activeCelebration={activeCelebration}
          onDismissCelebration={onDismissCelebration}
          highlightedRepIds={highlightedRepIds}
          leadGlowTeamId={leadGlowTeamId}
          embedded
        />
      </div>
    </div>
  );
};
