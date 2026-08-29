# Servidor de lenguaje 4D

Inicia y habla con el servidor de lenguaje 4D (tool4d) para IntelliSense, diagnósticos y funciones LSP relacionadas.

## Características

- Inicio automático de LSP al abrir un proyecto (configurable)
- Reutilización de sesión por proyecto
- Registro del canal de salida para el tráfico LSP
- Barra de estado: descubrimiento de tool4d y estado de conexión LSP

## Requisitos

Escritorio (Tauri) con un binario `tool4d` descubierto o configurado. El modo navegador usa una sesión de prueba.

## Ajustes

Cuando esta extensión está activada, **Ajustes → tool4d** muestra:

- Ruta a `tool4d` / `tool4d.app` (vacío = descubrimiento automático)
- Inicio automático al abrir el proyecto
- Lista de procesos del servidor de lenguaje (detener / detener todos)

**Ajustes → Salida** sigue controlando la verbosidad de los registros LSP.
