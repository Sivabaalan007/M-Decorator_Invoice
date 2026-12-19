import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { DesignStyle, EventType } from '@m-decorator/shared';
import { EVENT_META } from '@m-decorator/shared';
import {
  PDF_LAYOUT_LABELS,
  THEME_GROUP_LABELS,
  WEB_THEME_LIST,
  type ThemeGroup,
  type WebPdfTheme,
} from '../data/pdfThemes';

interface ThemeGalleryPickerProps {
  value?: DesignStyle;
  eventType?: EventType;
  onChange: (next: DesignStyle) => void;
}

type GroupFilter = 'all' | 'new' | ThemeGroup;

function ThemeMiniSheet({ theme }: { theme: WebPdfTheme }) {
  const { colors, decor, fontStyle } = theme;
  const layout = theme.layout ?? 'classic';
  const vars = {
    '--t-bg': colors.bg,
    '--t-paper': colors.paper,
    '--t-ink': colors.ink,
    '--t-muted': colors.muted,
    '--t-accent': colors.accent,
    '--t-accent2': colors.accent2,
    '--t-soft': colors.accentSoft,
    '--t-card': colors.cardBg,
    '--t-card-text': colors.cardText,
    '--t-border': colors.border,
  } as React.CSSProperties;

  if (layout === 'editorialSplit') {
    return (
      <span className="theme-thumb theme-thumb--layout-split" style={vars} aria-hidden="true">
        <span className="tt-split-rail">
          <span className="tt-split-logo" />
          <span className="tt-split-meta" />
          <span className="tt-split-meta is-short" />
          <span className="tt-split-qr" />
        </span>
        <span className="tt-split-body">
          <span className={`tt-split-title${fontStyle === 'serif' ? ' is-serif' : ''}`} />
          <span className="tt-split-rule" />
          <span className="tt-split-lines">
            <span />
            <span />
            <span />
          </span>
          <span className="tt-split-total" />
        </span>
      </span>
    );
  }

  if (layout === 'royalDossier') {
    return (
      <span className="theme-thumb theme-thumb--layout-dossier" style={vars} aria-hidden="true">
        <span className="tt-dossier-frame">
          <span className="tt-dossier-crest" />
          <span className="tt-dossier-title" />
          <span className="tt-dossier-plaque" />
          <span className="tt-dossier-foot">
            <span />
            <span />
            <span />
          </span>
        </span>
      </span>
    );
  }

  if (layout === 'atelierBento') {
    return (
      <span className="theme-thumb theme-thumb--layout-bento" style={vars} aria-hidden="true">
        <span className="tt-bento-top">
          <span className="tt-bento-brand" />
          <span className="tt-bento-hero" />
        </span>
        <span className="tt-bento-mid">
          <span />
          <span />
          <span className="is-tinted" />
        </span>
        <span className="tt-bento-card">
          <span className="tt-bento-card-head" />
          <span className="tt-bento-card-row" />
        </span>
      </span>
    );
  }

  if (layout === 'swissPoster') {
    return (
      <span className="theme-thumb theme-thumb--layout-swiss" style={vars} aria-hidden="true">
        <span className="tt-swiss-tab" />
        <span className="tt-swiss-mast">
          <span className="tt-swiss-title" />
          <span className="tt-swiss-meta" />
        </span>
        <span className="tt-swiss-rule" />
        <span className="tt-swiss-row">
          <span className="tt-swiss-label" />
          <span className="tt-swiss-lines">
            <span />
            <span />
          </span>
        </span>
        <span className="tt-swiss-total" />
      </span>
    );
  }

  return (
    <span
      className={`theme-thumb theme-thumb--band-${decor.coverBand} theme-thumb--div-${decor.divider}`}
      style={vars}
      aria-hidden="true"
    >
      <span className="theme-thumb__band" />
      <span className="theme-thumb__header">
        <span className={`theme-thumb__title${fontStyle === 'serif' ? ' is-serif' : ''}`} />
        <span className="theme-thumb__badge" />
      </span>
      <span className="theme-thumb__divider" />
      <span className="theme-thumb__lines">
        <span />
        <span />
        <span />
      </span>
      <span className="theme-thumb__total" />
    </span>
  );
}

export default function ThemeGalleryPicker({ value, eventType, onChange }: ThemeGalleryPickerProps) {
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');

  const recommendedTheme: DesignStyle | undefined = eventType ? EVENT_META[eventType]?.suggestedTheme : undefined;
  const newThemesCount = useMemo(() => WEB_THEME_LIST.filter((t) => t.layout && t.layout !== 'classic').length, []);

  const visibleThemes = useMemo(() => {
    if (groupFilter === 'all') return WEB_THEME_LIST;
    if (groupFilter === 'new') return WEB_THEME_LIST.filter((t) => t.layout && t.layout !== 'classic');
    return WEB_THEME_LIST.filter((t) => t.group === groupFilter);
  }, [groupFilter]);

  return (
    <div className="theme-gallery">
      <div className="theme-gallery__filters" role="tablist" aria-label="Filter PDF themes">
        {(['all', 'new', 'classic', 'wedding', 'modern'] as const).map((group) => {
          const isActive = groupFilter === group;
          const label =
            group === 'all'
              ? `All (${WEB_THEME_LIST.length})`
              : group === 'new'
                ? `New (${newThemesCount})`
                : THEME_GROUP_LABELS[group];
          return (
            <button
              key={group}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`theme-filter-chip${isActive ? ' active' : ''}`}
              onClick={() => setGroupFilter(group)}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="theme-gallery__grid" role="radiogroup" aria-label="Design Style">
        {visibleThemes.map((theme) => {
          const checked = value === theme.id;
          const isRecommended = recommendedTheme === theme.id;
          const layout = theme.layout ?? 'classic';
          const subText = layout !== 'classic' ? PDF_LAYOUT_LABELS[layout] : THEME_GROUP_LABELS[theme.group].split(' & ')[0];
          return (
            <div className="theme-gallery__option" key={theme.id}>
              <input
                id={`style-${theme.id}`}
                className="theme-radio"
                type="radio"
                name="designStylePicker"
                value={theme.id}
                checked={checked}
                onChange={() => onChange(theme.id)}
              />
              <label htmlFor={`style-${theme.id}`} className={`theme-gallery__card${checked ? ' is-selected' : ''}`}>
                <ThemeMiniSheet theme={theme} />
                <span className="theme-gallery__meta">
                  <span className="theme-gallery__name-row">
                    <span className="theme-gallery__name">{theme.shortLabel}</span>
                    {checked && (
                      <span className="theme-gallery__check" aria-hidden="true">
                        <Check size={12} strokeWidth={2.75} />
                      </span>
                    )}
                  </span>
                  <span className="theme-gallery__sub">
                    {isRecommended ? (
                      <span className="theme-gallery__rec">
                        <Sparkles size={10} aria-hidden="true" /> {subText}
                      </span>
                    ) : (
                      subText
                    )}
                  </span>
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
}
