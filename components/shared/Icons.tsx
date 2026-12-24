const paths = {
  pin: <><path d="M12 21.2S5.4 15.6 5.4 9.9a6.6 6.6 0 0 1 13.2 0c0 5.7-6.6 11.3-6.6 11.3Z"/><circle cx="12" cy="9.8" r="2.4"/></>,
  phone: <path d="M5.2 3.8h3.3l1.6 4.3L8 9.6a11.6 11.6 0 0 0 5.4 5.4l1.5-2.1 4.3 1.6v3.3a1.7 1.7 0 0 1-1.85 1.7C10.3 18.9 4.1 12.7 3.5 5.65A1.7 1.7 0 0 1 5.2 3.8Z"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
