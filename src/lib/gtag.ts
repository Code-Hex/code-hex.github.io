// The SSG shell sets window.__GA_ID__ when analytics is enabled for the
// build (GA_ID env var; empty disables it). Without it, events are dropped.
export const gaId: string =
  typeof window !== 'undefined' ? (window.__GA_ID__ ?? '') : '';

export type Event = {
  action: string;
  category: string;
  label?: Record<string, string | number | boolean>;
  value?: string;
};

// PVを測定する
export const pageview = (path: string) => {
  window.gtag('config', gaId, {
    page_path: path,
  });
};

// GAイベントを発火させる
export const event = ({ action, category, label }: Event) => {
  if (gaId === '') {
    return;
  }
  window.gtag('event', action, {
    event_category: category,
    event_label: label ? JSON.stringify(label) : undefined,
  });
};
