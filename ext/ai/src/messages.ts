import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'AI Assistant',
  'meta.description': 'Sidebar chat for code generation and patch suggestions.',
  readme: `# AI Assistant

Sidebar chat for code generation and patch suggestions in the 4D IDE.

## Features

- AI chat view in the activity bar
- Optional catalog context in prompts
- Commands to generate code and apply patches

## Settings

**Settings → AI Assistant** — enable the feature and catalog context.

Browser / desktop stubs may return placeholder replies until a backend is configured.
`,
  'views.sidebar': 'AI',
  'commands.category': 'AI',
  'commands.generate': 'Generate Code',
  'commands.applyPatch': 'Apply AI Patch',
  'settings.title': 'AI Assistant',
  'config.enabled.description': 'Enable the AI assistant sidebar',
  'config.includeCatalogContext.description': 'Include catalog summary in AI prompts by default',
  'ui.title': 'AI Assistant',
  'ui.placeholder': 'Ask to generate or update 4D code…',
  'ui.send': 'Send',
  'ui.applyLast': 'Apply last',
}

export const aiMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Assistant IA',
    'meta.description': 'Chat latéral pour la génération de code et les suggestions de correctifs.',
    readme: `# Assistant IA

Chat latéral pour générer du code et proposer des correctifs dans l’IDE 4D.

## Fonctionnalités

- Vue de chat IA dans la barre d’activités
- Contexte catalogue optionnel dans les invites
- Commandes pour générer du code et appliquer des correctifs

## Réglages

**Réglages → Assistant IA** — activer la fonction et le contexte catalogue.

Les stubs navigateur / bureau peuvent renvoyer des réponses factices tant qu’un backend n’est pas configuré.
`,
    'views.sidebar': 'IA',
    'commands.generate': 'Générer du code',
    'commands.applyPatch': 'Appliquer le correctif IA',
    'settings.title': 'Assistant IA',
    'config.enabled.description': 'Activer la barre latérale de l’assistant IA',
    'config.includeCatalogContext.description':
      'Inclure un résumé du catalogue dans les invites IA par défaut',
    'ui.title': 'Assistant IA',
    'ui.placeholder': 'Demandez de générer ou de mettre à jour du code 4D…',
    'ui.send': 'Envoyer',
    'ui.applyLast': 'Appliquer le dernier',
  },
  nl: {
    'meta.displayName': 'AI-assistent',
    'meta.description': 'Zijbalkchat voor codegeneratie en patchesuggesties.',
    readme: `# AI-assistent

Zijbalkchat voor codegeneratie en patchesuggesties in de 4D-IDE.

## Functies

- AI-chatweergave in de activiteitenbalk
- Optionele cataloguscontext in prompts
- Opdrachten om code te genereren en patches toe te passen

## Instellingen

**Instellingen → AI-assistent** — schakel de functie en cataloguscontext in.

Browser- / desktopstubs kunnen tijdelijke antwoorden teruggeven totdat een backend is geconfigureerd.
`,
    'views.sidebar': 'AI',
    'commands.generate': 'Code genereren',
    'commands.applyPatch': 'AI-patch toepassen',
    'settings.title': 'AI-assistent',
    'config.enabled.description': 'Schakel de zijbalk van de AI-assistent in',
    'config.includeCatalogContext.description':
      'Neem standaard een catalogussamenvatting op in AI-prompts',
    'ui.title': 'AI-assistent',
    'ui.placeholder': 'Vraag om 4D-code te genereren of bij te werken…',
    'ui.send': 'Verzenden',
    'ui.applyLast': 'Laatste toepassen',
  },
  de: {
    'meta.displayName': 'KI-Assistent',
    'meta.description': 'Seitenleisten-Chat für Codegenerierung und Patch-Vorschläge.',
    readme: `# KI-Assistent

Seitenleisten-Chat für Codegenerierung und Patch-Vorschläge in der 4D-IDE.

## Funktionen

- KI-Chat in der Aktivitätsleiste
- Optionaler Katalogkontext in Prompts
- Befehle zum Generieren von Code und Anwenden von Patches

## Einstellungen

**Einstellungen → KI-Assistent** — Funktion und Katalogkontext aktivieren.

Browser-/Desktop-Stubs können Platzhalterantworten liefern, bis ein Backend konfiguriert ist.
`,
    'views.sidebar': 'KI',
    'commands.generate': 'Code generieren',
    'commands.applyPatch': 'KI-Patch anwenden',
    'settings.title': 'KI-Assistent',
    'config.enabled.description': 'Seitenleiste des KI-Assistenten aktivieren',
    'config.includeCatalogContext.description':
      'Katalogzusammenfassung standardmäßig in KI-Prompts einbeziehen',
    'ui.title': 'KI-Assistent',
    'ui.placeholder': 'Bitten Sie, 4D-Code zu erzeugen oder zu aktualisieren…',
    'ui.send': 'Senden',
    'ui.applyLast': 'Letzten anwenden',
  },
  es: {
    'meta.displayName': 'Asistente de IA',
    'meta.description': 'Chat lateral para generación de código y sugerencias de parches.',
    readme: `# Asistente de IA

Chat lateral para generar código y sugerir parches en el IDE 4D.

## Características

- Vista de chat de IA en la barra de actividades
- Contexto de catálogo opcional en las indicaciones
- Comandos para generar código y aplicar parches

## Ajustes

**Ajustes → Asistente de IA** — active la función y el contexto de catálogo.

Los stubs de navegador / escritorio pueden devolver respuestas de marcador hasta que se configure un backend.
`,
    'views.sidebar': 'IA',
    'commands.generate': 'Generar código',
    'commands.applyPatch': 'Aplicar parche de IA',
    'settings.title': 'Asistente de IA',
    'config.enabled.description': 'Activar la barra lateral del asistente de IA',
    'config.includeCatalogContext.description':
      'Incluir un resumen del catálogo en las indicaciones de IA de forma predeterminada',
    'ui.title': 'Asistente de IA',
    'ui.placeholder': 'Pida generar o actualizar código 4D…',
    'ui.send': 'Enviar',
    'ui.applyLast': 'Aplicar el último',
  },
  it: {
    'meta.displayName': 'Assistente IA',
    'meta.description': 'Chat laterale per generazione di codice e suggerimenti di patch.',
    readme: `# Assistente IA

Chat laterale per generazione di codice e suggerimenti di patch nell’IDE 4D.

## Funzionalità

- Vista chat IA nella barra delle attività
- Contesto catalogo opzionale nei prompt
- Comandi per generare codice e applicare patch

## Impostazioni

**Impostazioni → Assistente IA** — attiva la funzione e il contesto catalogo.

Gli stub browser / desktop possono restituire risposte segnaposto finché non è configurato un backend.
`,
    'views.sidebar': 'IA',
    'commands.generate': 'Genera codice',
    'commands.applyPatch': 'Applica patch IA',
    'settings.title': 'Assistente IA',
    'config.enabled.description': 'Abilita la barra laterale dell’assistente IA',
    'config.includeCatalogContext.description':
      'Includi un riepilogo del catalogo nei prompt IA per impostazione predefinita',
    'ui.title': 'Assistente IA',
    'ui.placeholder': 'Chiedi di generare o aggiornare codice 4D…',
    'ui.send': 'Invia',
    'ui.applyLast': 'Applica ultimo',
  },
})
