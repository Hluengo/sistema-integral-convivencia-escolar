# Refinamiento visual y operativo V3.1

## Alcance

Refinamiento local de navegación, dashboard y Anotaciones. Se mantienen las
consultas, roles, permisos, aislamiento por establecimiento, RLS, contratos de
datos y flujos disciplinarios existentes. No se agregaron migraciones ni se
escribieron datos en Supabase. No se hizo merge, push ni deploy.

## Cambios

- El shell autenticado usa altura de viewport y scroll independiente para el
  contenido; el Sidebar mantiene su propio scroll y el drawer móvil queda dentro
  del viewport.
- El inicio guiado parte contraído, conserva esa preferencia por usuario y
  establecimiento, muestra avance/tareas pendientes y ofrece continuar con la
  primera tarea pendiente. Si el servidor reporta configuración completa, no
  ocupa espacio.
- Las tarjetas KPI comparten una estructura estable, formatean cifras con
  separador chileno y exponen ayuda accesible para la tasa de cierre. El
  dashboard ofrece creación directa de expediente y enlaces a cerrados.
- Anotaciones parte en **Todos**, opción que incluye estudiantes sin
  anotaciones disciplinarias. **Con registro disciplinario** conserva su
  alcance anterior. Los filtros móviles se aplican desde un drawer, con
  contador, chips y limpieza; se conserva exportación en móvil y se muestran
  resultados como tarjetas.
- Se diferencian conjunto realmente vacío, filtro sin coincidencias y fallo de
  carga con acción de reintento; se elimina la exposición del mensaje técnico
  de error en la vista.
- Fechas visibles usan `dd/mm/aaaa` y hora chilena cuando corresponde.

## Diagnóstico de “0 de 807”

La definición versionada de `get_student_annotation_summary` (baseline local)
parte desde estudiantes del tenant y hace `LEFT JOIN LATERAL` a los registros
del año escolar chileno. Por diseño puede retornar estudiantes con conteo cero.
El filtro `con_registro` de la interfaz solo muestra estudiantes con al menos
una anotación negativa o una carta efectiva. Por eso, una lista de 807
estudiantes y 0 resultados con
ese filtro es compatible con “807 estudiantes en el universo, ninguno con
registro disciplinario”; no demuestra que la RPC haya fallado.

La aplicación ahora parte en `Todos`, por lo que el contador refleja el
universo retornado por la RPC y el mensaje vacío explica qué filtro está activo.
No se consultó una base remota ni se obtuvo la respuesta autorizada de la RPC
para el tenant afectado; por lo tanto, no se afirma que esa sea la causa
confirmada de los 807/0 observados.

## Verificación

- Se añadieron pruebas unitarias para el filtro `Todos`, los estados vacíos y
  los formatos de fecha/número.
- Typecheck, lint, build web y suite unitaria se ejecutaron; la suite reportó
  1.129 pruebas aprobadas.
- Playwright pasó 5 pruebas UI sintéticas; el fixture de dashboard/sidebar
  comprobó 9 tamaños, overflow horizontal, navegación por teclado y Axe. Se
  actualizaron los props del fixture al ampliar el contrato del KPI.
- Playwright también abrió `http://localhost:3000` y confirmó la pantalla de
  inicio de sesión. No se usaron credenciales ni se pudo probar el shell
  autenticado o Anotaciones V3.1 en navegador real.
- Las capturas generadas por el fixture UI son sintéticas; no equivalen a
  capturas antes/después autenticadas de los flujos V3.1.
