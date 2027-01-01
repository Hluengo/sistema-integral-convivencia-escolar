# DESIGN.md — Sistema Integral de Convivencia Escolar

Autoridad visual del producto. Los tokens viven en `src/index.css`; los
componentes compartidos, en `src/shared/ui`. La identidad V3 debe servir a un
producto institucional de trabajo: expedientes y plazos se leen con rapidez,
sin convertir estados legales en decoración ni alterar la lógica del proceso.

## Dirección visual

**Premium Institutional SaaS**: azul marino profundo para navegación, superficie
perla para el espacio de trabajo, blanco para documentos y controles, azul
institucional para acciones y selección, y dorado reservado a detalles
institucionales decorativos. La navegación debe sentirse estable; el contenido,
preciso y legible.

La jerarquía y los controles familiares prevalecen sobre cualquier recurso
gráfico. No usar glassmorphism decorativo, neón, gradientes ornamentales,
sombras marcadas, tarjetas anidadas ni animaciones necesarias para revelar
contenido. El color no es el único portador de un estado.

## Tokens semánticos

| Rol | Tokens | Valor |
| --- | --- | --- |
| Navegación profunda | `navy-950` … `navy-600` | `#0B1327`, `#101D38`, `#142447`, `#1E335C`, `#294374` |
| Acción primaria | `brand-700` / `brand-600` / `brand-500` | `#2445B7` / `#3157D5` / `#4268E8` |
| Selección primaria | `brand-100` / `brand-50` | `#E0E7FF` / `#EEF2FF` |
| Fondo de trabajo | `surface` | `#F5F7FA` |
| Superficie secundaria | `surface-secondary` | `#F8FAFC` |
| Hover de superficie | `surface-hover` | `#F1F5F9` |
| Texto principal | `neutral-900` / `neutral-800` | `#0F172A` / `#1E293B` |
| Texto secundario | `neutral-600` / `neutral-500` | `#475569` / `#64748B` |
| Borde | `border-default` / `border-strong` | `#E5E9F0` / `#CBD5E1` |
| Acento institucional | `gold-500` / `gold-100` | `#B69A58` / `#F5EEDC` |

Los alias `brand-*` preservan compatibilidad con componentes existentes. Los
tonos de estado actuales (`success`, `warning`, `danger`, `info`, severidad y
fases) se mantienen; cada vista debe usar el token semántico que corresponda,
no introducir hex sueltos.

## Tipografía y densidad

- Inter es la familia de interfaz actual; JetBrains Mono se reserva para
  códigos y datos de medición.
- Título de página: 28 px como objetivo; títulos de bloque: 18 px; texto de
  trabajo: 14–15 px; labels y ayuda: 13 px como objetivo en superficies V3.
- Números y tablas usan cifras tabulares donde ya se aplican.
- La UI existente conserva excepciones históricas menores mientras se migra
  cada módulo; cualquier superficie nueva V3 evita texto operativo menor a
  13 px.
- Ritmo basado en múltiplos de 4 px; controles de 40–44 px; esquinas de 8 px
  en controles, 12 px en tarjetas y hasta 16 px en diálogos.

## Shell

- Sidebar: `navy-900`; persistente desde 1280 px, expandido 248 px y colapsado
  72 px. En anchos menores, drawer. Identidad
  institucional y cuenta arriba, grupos de navegación con contraste claro,
  activo en `navy-700`, foco visible y tooltips al colapsar.
- Header: superficie blanca, borde fino, 64 px; búsqueda existente de
  acceso `Ctrl K` / `⌘K`. No duplicar el perfil en escritorio; conservar acceso
  compacto móvil.
- Privacidad visual oculta identidad en saludo, avatar, correo, rol y nombres
  en componentes que la implementan; nunca sustituye permisos ni RLS.

## Accesibilidad, estados y movimiento

- Objetivo WCAG 2.2 AA: contraste de texto normal de al menos 4.5:1 y foco
  visible. El texto neutral-400 no se usa para contenido legible.
- Iconos solos necesitan nombre accesible. Controles táctiles prioritarios:
  44 × 44 px. Teclado y `prefers-reduced-motion` deben seguir funcionando.
- El contenido es visible en su estado base. Las animaciones pueden enfatizar
  cambios, nunca ser requisito de renderizado.
- Error, éxito, advertencia y estado documental incluyen texto además del
  color.

## Cobertura V3 y mantenimiento

La capa compartida V3 se aplica en `PageHeader`, `Button`, `Input`, `Select`,
`FilterBar` y tarjetas, para mantener la misma jerarquía en vistas y diálogos.
Los módulos principales cubiertos son Panel ejecutivo, Expedientes activos y
cerrados, Estudiantes, Anotaciones, Informes, Administración, Plataforma y el
Asistente Legal y el detalle del Expediente (resumen, ruta, historial y
formularios de actuaciones).
La composición propia del papel A4 y la previsualización de documentos conserva
su escala de impresión y no hereda estilos de pantalla.

Las superficies existentes no se sustituyen por fixtures ni se cambian sus
contratos de datos. Al modificar un módulo, actualizar primero sus componentes
compartidos; mantener controles táctiles, reflow, foco visible y modo de
privacidad. Las excepciones específicas —por ejemplo, tablas con desplazamiento
horizontal interno o documentos de impresión— deben seguir siendo explícitas y
no causar scroll horizontal de página.

La prueba sintética `tests/ui-v2.spec.ts` verifica el shell y los componentes
comunes con Axe y reflow en resoluciones representativas. Es una cobertura
automatizada de regresión, no una certificación WCAG de todas las rutas con
datos reales.
