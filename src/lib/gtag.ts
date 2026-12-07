export const gaId: string = 'G-1RPVDNM9XX';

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
