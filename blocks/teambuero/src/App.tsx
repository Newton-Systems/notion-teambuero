import { useTheme } from "@notionhq/custom-blocks/react"
import { useEffect } from "react"
import { Buero } from "./Buero"
import { useTeam } from "./useTeam"

/** Das Büro läuft auch ohne Datenbank: Dann stehen alle Mitglieder auf einer Fläche, nur speichern geht nicht. */
export function App() {
  const team = useTeam()
  const thema = useTheme()
  useEffect(() => {
    document.documentElement.dataset.bild = thema
  }, [thema])
  if (team.laedt) {
    return (
      <div className="leer" role="status">
        <span className="puls" aria-hidden="true" />
        Das Licht geht an …
      </div>
    )
  }
  if (!team.personen.length) {
    return (
      <div className="leer">
        <h3>Noch niemand da</h3>
        <p>
          {team.hinweis ?? "Der Block findet keine Mitglieder."} Lade die Seite neu und bestätige den Zugriff, oder verbinde
          in den Block-Einstellungen unter „Data access“ eure Team-Datenbank.
        </p>
      </div>
    )
  }
  return <Buero team={team} />
}
