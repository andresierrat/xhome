// Iconos locales, siempre acompañados de texto visible.
const dibujos = {
  casa: <><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" /></>,
  temperatura: <><path d="M9 14.5V5a3 3 0 0 1 6 0v9.5a5 5 0 1 1-6 0Z" /><path d="M12 8v9" /></>,
  presion: <><path d="M5 18a9 9 0 1 1 14 0" /><path d="m12 12 4-4M8 20h8" /><circle cx="12" cy="12" r="1" /></>,
  entrada: <><path d="M5 21V3h14v18M9 3v18M3 21h18" /><path d="M13 12h1" /></>,
  aire: <><path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a2 2 0 1 1-2 2M3 16h7a3 3 0 1 1-3 3" /></>,
  luz: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1" /></>,
  lluvia: <><path d="M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 1 9M7 17l-1 3M12 17l-1 4M17 17l-1 3" /></>,
  alarma: <><path d="M6 16V9a6 6 0 0 1 12 0v7l2 2H4l2-2ZM10 21h4M12 6v5" /></>,
  pantalla: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4M7 9h10M7 12h6" /></>,
  grafica: <><path d="M4 3v17h17M7 14l4-5 4 3 5-7" /></>,
};
export default function Icono({ nombre, ...props }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{dibujos[nombre] ?? dibujos.casa}</svg>;
}
