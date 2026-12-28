const PFADE = {
  suche: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4",
  zu: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  ganz: "M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4",
  stift: "M4 20l1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3",
  wuerfel: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01",
  zurueck: "M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6",
  haken: "M5 12.5l4.5 4.5L19 7.5",
  seite: "M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
} as const

export function Zeichen({ art }: { art: keyof typeof PFADE }) {
  return (
    <svg className="zeichen" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PFADE[art]} />
    </svg>
  )
}
