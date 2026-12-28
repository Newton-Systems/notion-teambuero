import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

worker.customBlock("teambuero", {
  name: "Teambüro",
  description: "Euer Team als kleine Figuren in einem 3D-Büro, mit Baukasten für den eigenen Avatar.",
  icon: { type: "emoji", emoji: "🏢" },
  slashCommand: "teambuero",
  version: 1,
  path: "./blocks/teambuero",
  command: "npx vite build",
  output: "dist",
  // Die Schlüssel (people, title, …) nutzt der Code. Welche Datenbank und welche Spalten
  // dahinterstehen, wählt man später in den Block-Einstellungen.
  dataSources: {
    people: {
      name: "Team",
      description: "Eine Zeile je Person: eigene Datenbank oder das People-Verzeichnis",
      properties: {
        title: { name: "Name", type: "title" },
        person: { name: "Person", type: "people" },
        department: { name: "Abteilung", type: "select" },
        role: { name: "Position", type: "rich_text" },
        about: { name: "Über mich", type: "rich_text" },
        avatar: { name: "Avatar", type: "rich_text" },
        membership: { name: "Mitgliedschaft", type: "select" },
      },
    },
  },
  pages: {},
  // Nur anfordern, was der Block wirklich tut.
  grants: [
    // Alle Mitglieder mit Namen und Profilbild, ohne E-Mail-Adressen.
    { action: "user.read", resource: "workspace" },
    { action: "page.read", resource: "data_source:people" },
    // Eine Zeile anlegen, wenn jemand zum ersten Mal den eigenen Avatar speichert.
    { action: "page.insert", resource: "data_source:people" },
    { action: "page.update", resource: "data_source:people" },
  ],
})
