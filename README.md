# Entreno

Entreno es una aplicación web local para registrar un ciclo flexible de tres entrenamientos principales y un cuarto opcional.

## Ejecutar localmente

Los archivos son estáticos. Puedes servir la carpeta con cualquier servidor HTTP; por ejemplo, si tienes Python:

```bash
python -m http.server 8000
```

Después abre `http://localhost:8000`. También puede abrirse `index.html` directamente, aunque un servidor local reproduce mejor el entorno de GitHub Pages.

## Publicación en GitHub Pages

Se publica la raíz de `main` sin compilar. Entreno 6 instala `sw.js` en su propia ruta en HTTPS o localhost. Tras la primera carga completa funciona sin conexión mientras se conserve la caché. Sin service worker hace falta red para cargar la página. El worker guarda solo la interfaz, no los datos. Mantener sincronizados versión, URL y orden de estáticos en `index.html` y `sw.js`. Las actualizaciones detectadas esperan al cierre de las ventanas de la app.

Desde Entreno 6.3 la misma web puede añadirse a la pantalla de inicio en modo independiente con `manifest.webmanifest` e `icons/` (precacheados por `sw.js` sin `?v=`). No requiere App Store. Al arrancar se solicita almacenamiento persistente (`navigator.storage.persist()`) y Ajustes → Tus datos indica si el navegador lo ha concedido. Esto reduce el riesgo de eliminación automática, no sustituye una copia JSON externa. Durante una sesión activa y visible se solicita mantener la pantalla encendida con Wake Lock si el navegador lo admite; se desactiva en Ajustes → Pantalla encendida y se libera al pausar, finalizar, ocultar la página, entrar en recuperación o salir de sesión. El botón «Ir a la serie pendiente» lleva a la entrada correspondiente sin completar ni modificar ningún dato.

## Estructura

- `index.html`: estructura semántica y contenedores de la aplicación.
- `manifest.webmanifest` e `icons/`: instalación como app (iconos normales y adaptables).
- `styles.css`: diseño móvil, modo oscuro, safe areas y estados visuales.
- `app.js`: programa de entrenamiento, estado, persistencia, temporizador, progresión y renderizado.
- `insights.js`: fechas civiles de Madrid, relación plan/registro, métricas y reglas deterministas de progresión.
- `debrief.js`: análisis en directo y retrospectivo de series realizadas, sin guardar una segunda copia.
- `views.js`: agenda, evolución, recuperación y aceptación explícita de sugerencias. Las gráficas son SVG nativos; no se carga nada de una CDN.

## Rutina

La rutina completa está centralizada al principio de `app.js` en `workoutProgram`. Cada ejercicio diferencia formalmente:

- `warmupSets`: series de aproximación con carga orientativa, repeticiones y descanso propios. Se registran, pero no cuentan como volumen efectivo ni intervienen en la doble progresión.
- `workingSets`: series efectivas con rango de repeticiones y RIR objetivo. Son las únicas que cuentan en el resumen de la sesión y en las recomendaciones de carga.

Para cambiar aproximaciones o series efectivas, edita sus arrays correspondientes dentro de `workoutProgram`; los descansos entre series y entre ejercicios siguen en `restSeconds` y `transitionRestSeconds`.

## Ciclo 3+1

En **Elige qué entrenar hoy** puedes empezar cualquier sesión, aunque no sea la sugerida. El orden de referencia es A (torso, 16 efectivas), B (pierna, 12), C (full body, 13) y D (complementario, 12) opcional. Si toca A pero haces B, al finalizar solo se guarda B y aparece C. Abrir la ficha no cambia ni el historial ni la agenda. Una sesión activa o pausada impide empezar otra. Tras C puedes hacer D u omitirla. No se crean entrenos por los días saltados.

**La siguiente sesión no es una cita.** Durante las cuatro primeras semanas desde la primera sesión registrada del 3+1, la recomendación es hacer solo A, B y C. D sigue disponible si hay recuperación suficiente. No hay reinicio los lunes. La portada y la ficha comparan los músculos de la sesión prevista con las series efectivas realizadas recientemente, incluso en sesiones parciales. Por ejemplo, tras la sentadilla de B se considera el solapamiento con el peso muerto de C; tras el press de hombro de D se considera el de A. La referencia de 48–72 horas se muestra con fechas locales desde la última serie coincidente (o desde el final de la sesión si no hay hora de la serie). Es orientativa y nunca deshabilita el inicio. Las aproximaciones, los ejercicios omitidos y las series pendientes no cuentan para este aviso.

- **Finalizar** guarda el entrenamiento y avanza al siguiente. Una sesión con todas las efectivas realizadas figura como completa. Si quedan series pendientes o ejercicios omitidos, la confirmación muestra el recuento y se guarda como parcial. Las aproximaciones llevan un registro independiente.
- **Pausar entrenamiento** guarda la sesión activa, las entradas y el tiempo restante del descanso. Puedes cerrar la app y reanudar desde la portada. El tiempo en pausa se descuenta de la duración. Si el descanso ya estaba pausado manualmente, sigue así al volver.
- **Cancelar** pide confirmación y descarta la sesión activa. El historial y la posición del ciclo se conservan. La decisión de omitir D también se guarda por separado del historial.

En la ficha de B puedes activar la tercera serie de sentadilla para las próximas sesiones. En cada ejercicio, **Variante y descansos** permite identificar el equipo y ajustar los descansos de esa sesión, incluidos los de aproximación. El temporizador arranca en el límite inferior de los rangos y la transición tiene inicialmente el mismo valor que el descanso entre series.

El press plano de A y C se realiza en máquina o con mancuernas. Las referencias de otras variantes de registros anteriores no se convierten en sugerencias para el entrenamiento actual; permanecen en el historial.

Cada serie conserva la variante con la que empezaste a registrarla. Usa el mismo nombre para el mismo equipo, por ejemplo «Máquina 2», y el mismo criterio de peso para las mancuernas. «Máquina» o «Polea» sin identificar no generan comparaciones. Una sesión con variantes mezcladas puede aportar sus series identificadas a la gráfica de cada variante, pero no da derecho a subir de peso. Las búlgaras registran repeticiones de cada pierna.

## Agenda y recuperación

La agenda semanal/mensual usa fechas civiles de Madrid, semanas desde el lunes y un plan por fecha. Sugiere el siguiente día del ciclo teniendo en cuenta lo realizado y los planes pendientes anteriores. Si eliges otro orden, avisa; nunca inicia una sesión ni convierte un plan en historial. Los días sin datos no son descansos registrados. Un descanso se planifica expresamente. Los avisos de agenda comparan fechas sin hora con trabajo coincidente (real o previsto) a hasta dos días de distancia; no equivalen a 48 horas exactas. En la portada se mantienen las ventanas orientativas desde la hora del estímulo real.

Una sesión se asigna a la fecha madrileña de inicio (fin solo si falta inicio). Para el cumplimiento se emparejan fecha y entrenamiento exactos, una sola vez. Los planes ya realizados se conservan. Puedes mover un plan pendiente, incluso vencido, a una fecha libre sin cambiar ninguna sesión. El porcentaje describe la agenda **vigente**: no hay un registro de todas sus revisiones. La exportación ICS incluye entrenamientos previstos desde hoy como eventos de día completo, con identificadores estables; es una copia, no sincronización con cuentas.

La ficha diaria opcional registra energía, fatiga, agujetas, molestia muscular/articular, percepción en la pierna izquierda y una nota. Puede editarse desde la portada o la sesión. Los registros anteriores se consultan en Evolución; un día sin registro nunca se interpreta como buena recuperación. No se hacen diagnósticos.

## Cómo leer Evolución

- Periodos de 4/8/12 semanas móviles, incluido hoy en Madrid, o todo el historial. La comparación usa el periodo inmediatamente anterior de igual número de días. Frecuencia = entrenos con al menos una efectiva × 7 / días del periodo. Los recuentos semanales y mensuales son los registrados dentro del filtro, incluso en semanas o meses incompletos.
- Una efectiva marcada cuenta para frecuencia/series aunque no pueda usarse como dato de fuerza. No cuentan aproximaciones, pendientes ni ejercicios omitidos. La duración media resta pausas y solo incluye tiempos positivos de hasta seis horas para evitar cronómetros olvidados. Un plan vencido solo se considera cumplido con sesión completa del mismo tipo y fecha; las parciales se desglosan. Se excluyen descansos, fechas futuras y el día actual si aún no se ha cerrado sesión.
- Volumen muscular = series por grupo **principal**, no tonelaje global: presses de pecho/aperturas/fondos → pectorales; tirones/remos → espalda; presses de hombro/laterales/reverse → hombros; curls y extensiones de brazos → bíceps y tríceps; sentadillas, prensa y extensiones → cuádriceps; peso muerto y curl femoral → cadena posterior. Gemelos, abdominales y aductores se separan; sin identificación suficiente, «sin clasificar». El mapa de solapamiento de recuperación sí incluye músculos secundarios.
- Por ejercicio **y variante exacta**: carga máxima, mejores repeticiones a la carga de referencia (la más alta de la última exposición del periodo), detalle de series, y volumen registrado = kg anotados × reps. En unilaterales con ambos lados registrados se suman las reps para volumen y se usa el lado de menos reps para rendimiento. No se duplican por defecto los kg de mancuernas. Una sesión parcial puede tener menos volumen sin que haya caído la fuerza.
- La mejor serie se ordena por carga y después por reps. Los récords históricos se separan del mejor resultado del periodo. La 1RM **estimada** usa Epley, kg × (1 + reps / 30), solo en los básicos bilaterales con barra libre identificada, 2–10 reps y RIR anotado 0–2. No es una medición ni una carga prescrita. No se interpolan puntos ni se inventan pesos, RIR o repeticiones ausentes.

## Entreno 9.6–9.8 · decisiones, conversación y guía en directo

Publicación conjunta en la 9.8. Misma rutina 3+1, reglas de carga, ciclo y formato V5. Todo se calcula en el dispositivo usando los registros disponibles; no hay una API de IA, cuenta ni pago adicional.

**9.6 · Evolución → ¿Acierta el entrenador?** Cuenta series, no entrenamientos. Compara los objetivos guardados al registrar tus series con el resultado al peso propuesto y con RIR evaluable. La app no cuenta otra carga como fallo, no inventa objetivos para sesiones antiguas ni atribuye causalidad. Abre un ejercicio para ver las últimas 30 decisiones por equipo y pauta y qué ocurrió cuando se repitió el objetivo. Los totales consideran toda la historia evaluable. Corregir o archivar un registro actualiza el análisis.

**Evolución → Por ejercicio → Decisiones y previsiones.** Una simulación distinta del recuento anterior compara cinco formas de estimar las reps: mediana, conservadora, progresión, tendencia y separación entre días. Usa hasta 12 días previos completos a igual peso y pauta, por posición de serie, sin entrenar con el día que se predice. Tras cuatro días iniciales, se mide el error en los siguientes. Para cambiar la mediana hay que ganar en la mayoría de al menos cuatro pruebas y mejorar el error medio en 0,25 reps o más. Solo cambia la estimación informativa, no las series, el peso recomendado ni los avisos.

**9.7 · Mi entrenador → Preguntar.** Prueba «¿Cómo voy en press inclinado?», «¿Y cuándo podré subir?» y «¿Y si descanso 30 segundos más?». Si te pregunta el equipo, indica su nombre exacto. Para el contraste de descansos marca el inicio de la segunda serie y compara dos días por condición (descanso de plantilla o 30 s más, ±10 s), con primera serie equivalente y sin pausas. También entiende «¿Estoy mejorando aunque no suba de peso?», «¿Qué pasa cuando duermo mal?» y «¿En qué músculo estoy progresando menos?». Los contrastes usan hasta 112 días y describen asociaciones, no diagnósticos. Limpiar borra el contexto temporal.

**9.8 · Sesión → Guía de serie · vista rápida.** Verás la serie pendiente, la anterior si es comparable, objetivo, RIR y confianza. «Usar» solo copia el peso en la serie vacía. En Ajustes → Guía por voz, dejarla desactivada mantiene el silencio de voz. Si ya estaba activa, mantiene el comportamiento anterior. Puedes elegir solo siguiente serie, avisos importantes (fin de descanso y alertas) o completo (añade indicaciones, logros y resumen al guardar). Los récords comparan carga registrada para esa posición y equipo, con referencia previa de iguales reps y margen suficiente. La síntesis requiere voz española local y app visible. No usa micrófono ni voz remota. Sonido y vibración siguen siendo independientes.

## Entreno 9.3–9.5 · perfiles, progreso y planificación

Publicación conjunta en la 9.5. Los cálculos se hacen en el navegador al consultar cada panel. No hay API externa ni un historial paralelo. La rutina 3+1, las reglas de progresión y el formato V5 no cambian.

**9.3 · Evolución → Mi respuesta · grupos y fatiga.** Contrasta 7, 14, 28 y 56 días con el periodo anterior de la misma duración. Las series reales de los parciales suman; sin registro de RIR o fatiga no se presupone que todo fuese bien. El perfil por grupo cuenta series principales, cambios de rendimiento y resultados según separación y volumen directo en los siete días previos. No mide la recuperación fisiológica ni prescribe horas de descanso.

**9.4 · Evolución → Por ejercicio → Variante exacta → ¿Qué explica mi progreso?** Distingue mejoras de margen, evolución entre series, respuesta a subidas y diferencias por lado si se registraron ambos. La curva se muestra con tres días; una caída inusual frente a tres días previos con las mismas reps y RIR de S1 invita a revisar la estimación del esfuerzo. En «Qué pudo influir» busca contrastes de sueño, fatiga, espera antes de S2, volumen y ejercicios coincidentes en la misma sesión o las 72 horas anteriores. Al menos dos días por condición. Son asociaciones, no causas. «Sin registro» no significa que no se realizara ese trabajo.

Los perfiles usan hasta 112 días de historial; para comparar rendimiento hacen falta ejercicios con todas las efectivas, mismo equipo y pauta, RIR, peso uniforme y sin incidencias. Se admiten equivalencias antiguas seguras, no vínculos manuales para calcular tendencias. En búlgaras se usa el lado menor para comparar sesiones y se muestran ambos en el análisis lateral. Los paneles tienen ventanas propias, independientes del filtro de la gráfica.

**9.5 · Evolución → ¿Y si cambio el peso? → Comparar cargas y próximas sesiones.** La primera propuesta procede del entrenador actual. Si hay una trayectoria sostenida al mismo peso se simulan hasta tres sesiones adicionales sin pasar del rango, como máximo una repetición total extra por sesión. Nada queda registrado como realizado. Las medias por serie requieren cuatro días a esa carga o interpolación entre dos pesos cercanos con al menos tres días cada uno. Se ocultan las proyecciones ante referencias insuficientes, avisos o solapamiento reciente.

**Agenda → Organizar mis próximos 7 días.** Selecciona huecos o abre «Escribir disponibilidad» y prueba «lunes, jueves 35 min y sábado una hora». Usa nombres completos y duraciones del selector. Copiar solo rellena días libres del formulario. Ajusta el máximo de sesiones nuevas y, si quieres, admite huecos cortos. La propuesta tiene en cuenta planes previos, el ciclo, los parciales recientes, señales de recuperación y tiempo. D sigue siendo opcional. Se priorizan sesiones principales y se favorecen días más separados si tus datos lo respaldan. Sin hora concreta revisa el intervalo real. Solo «Añadir a mi agenda» guarda fecha y entrenamiento: una sesión corta prioriza ejercicios sin recortar la plantilla ni cambiar el ciclo. Puedes seguir entrenando en el orden que elijas.

## Entreno 9.0–9.2 · laboratorio, seguimiento y balance mensual

Se publican juntas en la 9.2. Análisis local y sin servicios de pago. No se modifican la rutina 3+1, las cargas sugeridas, los descansos ni el ciclo. Se conserva el formato V5: la confianza de los objetivos nuevos, el motivo de un parcial y los recordatorios son opcionales. No hay que volver a introducir los pesos.

**9.0 · Evolución → Por ejercicio → Laboratorio.** Compara los días completos de un ejercicio por equipo, pauta y peso uniforme con RIR, sin incidencias. Puede aprovechar ejercicios completos de sesiones parciales y equivalencias automáticas compatibles, no asociaciones manuales. Usa un registro por día de Madrid. La predicción de S1 a la última carga es descriptiva, no el objetivo de la siguiente sesión. Se omite si faltan referencias recientes, hay cautela en el simulador o el resultado es atípico.

Sobre los últimos 20 días comparables, cada estimación usa de 4 a 8 días anteriores. Se contrasta la media con una media ponderada y dos regresiones lineales sobre el orden de los entrenamientos (una penaliza la pendiente). Para cambiar de modelo hacen falta al menos cuatro predicciones posteriores, reducir el error absoluto medio en 0,25 reps y ganar en más de la mitad de los días. La frecuencia suavizada de cumplir los mínimos es (aciertos + 1)/(días + 2). Los aciertos por confianza solo cuentan objetivos realmente registrados y evaluables; los antiguos sin nivel no se reclasifican.

Puedes observar S2 con distintos descansos medidos o separaciones entre días, comparar saltos idénticos tras consolidar más o menos tiempo y consultar cómo llegas a A tras D. Mínimo dos observaciones por condición; son asociaciones, no causas. «Recordármelo con este equipo» propone una nota para ese ejercicio, sin cambiar el entrenamiento. Confírmala para conservarla o quítala en Ajustes → Memoria del entrenador.

**9.1 · Inicio y vista de cada entrenamiento.** Despliega el plan para ver duración, recuperación, prioridades y bajadas pendientes. Una caída de al menos una repetición por serie de media, con un mínimo de dos en total y sin más margen respecto a un día comparable en las tres semanas anteriores, abre seguimiento. Se cierra al recuperar repeticiones y margen totales cumpliendo la pauta con ese peso y equipo. Tras seis semanas sin repetir esa carga en condiciones comparables, queda como nota histórica sin prioridad. Se recalcula desde el historial, sin duplicarlo. Preguntas opcionales sobre sueño o recuperación si faltan tras un descenso o subida exigente. Al cerrar un parcial puedes indicar tiempo, fatiga u otro motivo.

**9.2 · Inicio → Informes → Este mes o Mes anterior.** Compara el número de series con los días inmediatamente anteriores de igual duración. Además de los avances y la agenda, revisa repeticiones, RIR, distribución por grupo principal, incidencias, fatiga registrada, motivos de parciales y acierto de objetivos. Tres prioridades orientativas. No se mide la ganancia de músculo ni se presupone que los días sin anotaciones fueran buenos o malos.

## Entreno 8.7–8.9 · memoria, guía en directo y bloques

Se publican juntas en la 8.9, sin servidores adicionales, API ni suscripciones. Todo el análisis usa datos del dispositivo. No cambia la plantilla 3+1, la secuencia ni el formato V5. Los recordatorios y el ajuste de voz son opcionales y se incluyen en las exportaciones.

**8.7 · Mi entrenador.** La conversación se borra al salir. Solo una preferencia confirmada se conserva. Prueba «Recuerda que entreno después del trabajo» (recordatorio), «Prefiero progresar más despacio en sentadilla» o, con el equipo identificado, «Esta máquina me resulta más difícil» (prudencia por equipo). La prudencia espera tres días comparables al máximo con el margen previsto antes de proponer una subida. Puedes revisar y olvidar estas preferencias en Ajustes → Memoria del entrenador. «Las mancuernas suben de 2 en 2 kg» permite confirmar el salto para un ejercicio con mancuernas identificado. Ese valor se edita o quita en Salto de carga, como cualquier otro incremento.

La hoja de ruta contrasta días al mismo peso con sueño, energía o estrés registrados (al menos dos días por grupo), intervalos entre sesiones, respuesta a saltos y resultados de objetivos reales de S1. Si al menos dos tercios de las últimas 4–6 propuestas evaluables a la carga actual fueron exigentes, incluida la más reciente, se modera el aumento de repeticiones. No se inventan propuestas antiguas ni se justifican subidas extra.

**8.8 · Durante el entrenamiento.** Con al menos tres referencias recientes a igual peso, pauta y equipo, se contrasta la pérdida entre las mismas posiciones. Una caída de dos o más reps que supere la media al menos en dos modera el objetivo en directo. Se muestran indicios como espera marcada, carga, esfuerzo o trabajo previo, sin concluir que sean la causa. Si procede puedes mantener o ampliar solo el descanso actual 30 o 60 s. No cambia el descanso de la rutina ni se registra una serie automáticamente.

En Ajustes → Guía por voz, el aviso opcional al terminar el descanso requiere sesión visible y voz española identificada por el navegador como local. También puedes pulsar «Escuchar siguiente serie». No usa micrófono, dictado, descarga de voces ni servicios de voz remotos. La disponibilidad y reproducción dependen del dispositivo y sus permisos. Sigue disponible la indicación visual.

**8.9 · Inicio → Mi bloque de entrenamiento.** La fase orientativa usa A/B/C de las últimas seis semanas, tendencias de 21 días y recuperación reciente. Adaptación, acumulación, progresión, consolidación y recuperación no son una pauta médica ni modifican tu plan. Las parciales suman trabajo real, no sesiones completas. D no es obligatoria. En Evolución → Por ejercicio → Mi hoja de ruta se muestran objetivo, rango, margen y posibles frenos separados por equipo y pauta. La estimación de sesiones para llegar al máximo solo aparece con cinco días recientes al mismo peso, ritmo positivo regular, margen suficiente y una propuesta de sumar reps. No es una fecha prometida.

## Entreno 8.5–8.6 · entrevista, balance y simulaciones

Se entregan juntas en la 8.6. Sin cuentas, API, modelos externos ni pagos. Se mantiene la rutina 3+1, la progresión y el formato V5. Conservar el mismo origen y navegador importa: no hay sincronización entre dispositivos.

**8.5 · Antes y después.** En la vista previa, «¿Cómo llegas hoy?» actualiza Recuperación de hoy sin duplicarla. Recuperación muscular buena corresponde a fatiga baja y viceversa. En el cierre (o en Inicio para la última sesión del día) puedes valorar dificultad, energía final y ajuste de los pesos, y señalar el ejercicio más difícil entre los realizados. Las respuestas opcionales viajan con la sesión en el JSON como `exitSurvey`. Otro toque quita una respuesta. No sustituyen a las series ni al RIR. El informe semanal combina resultados y sensaciones para proponer hasta tres prioridades. Los recuentos se asignan al día de inicio. El contraste con la recuperación diaria requiere dos fechas por grupo con las cuatro respuestas, y no demuestra causalidad.

**8.6 · Evolución → Por ejercicio → ¿Y si cambio el peso?** Estima repeticiones de la primera serie (S1) por equipo y pauta del 3+1, si hay referencia reciente y la progresión admite mostrar objetivos. Usa hasta 12 días en 12 semanas con todas las efectivas comparables, carga uniforme positiva, ejecución sin incidencias y RIR registrado. Admite equivalencias automáticas compatibles, no vínculos manuales. Una sesión parcial puede aportar un ejercicio completo. Separamos, por ejemplo, el press plano de dos y de tres series. En sentadilla también se pueden comparar ambas pautas: la configurada aparece primero y simular la otra no la activa.

- Con cuatro días a la misma carga muestra media, dispersión, rango observado, tendencia y frecuencia de cumplir el mínimo de reps y RIR; no garantiza el próximo resultado. Con cinco, destaca si la última S1 supera en dos o más reps todas las anteriores con margen suficiente.
- Solo interpola pesos no observados entre dos cargas cercanas (hasta 10 % entre sí) con tres días por carga y medias coherentes. No extrapola. El botón +2,5 kg parte de la última carga comparable, no suma sobre lo escrito. La vuelta tras 14 días es una referencia prudente, no una nueva prescripción.
- Compara cinco métodos al reunir tres días comunes: base, conservador, personalizado, ajustado por esfuerzo previo y media. Reconstruye objetivos con días anteriores y saltos estándar, sin información del resultado de prueba salvo el peso a contrastar. Mide el error absoluto medio de reps a igual peso. No cambia el método de progresión real.

**Inicio → ¿Y si hago D mañana o solo tengo 40 min?** Contrasta agenda, solapamiento y ciclo; D sigue siendo opcional. Para 40 minutos prioriza según tus preferencias y descansos. No guarda nada en la agenda ni altera el orden o los ejercicios.

## Entreno 8.2–8.4 · aprendizaje y seguimiento locales

Se publican juntas en la 8.4. No hacen falta cuentas, API, modelos externos ni suscripciones. Las anotaciones son opcionales en el formato V5, sin reescribir los históricos. El programa, los descansos, los temporizadores y las variantes del 3+1 se mantienen.

**8.2 · Memoria.** En Evolución, por ejercicio y equipo, se comparan repeticiones, saltos de peso, respuesta a las subidas propuestas para la primera serie y resultado del siguiente día comparable. Máximo 12 días con pauta coincidente, carga uniforme, RIR y sin incidencias. No se inventan propuestas antiguas. Si entre las últimas 4–6 subidas de S1 evaluables al menos dos de cada tres fueron exigentes, incluida la última, se pide una tercera confirmación en el máximo antes de volver a subir. Nunca se autoriza más peso por este cálculo. El orden observado, separación y esperas se contrastan a carga constante con al menos dos días por grupo. Son asociaciones, no causas.

**8.3 · Guía de serie.** Activación voluntaria durante el entrenamiento. Prioriza la serie pendiente y conserva la explicación. Confianza alta: al menos cuatro días recientes a esa carga, margen suficiente y variación de hasta dos repeticiones en esa posición. Media desde dos; baja con menos referencias o señales adversas; insuficiente sin referencias evaluables. La estimación, distinta de la meta, parte de la mediana de 3–6 días a igual peso y se ajusta con el desvío de hoy; se oculta ante bajadas claras o reducciones de carga. La última aproximación admite Fácil, Normal o Difícil. Difícil retira la propuesta inicial del día para ese equipo o conserva una reducción; Fácil no da permiso para subir.

«Empiezo» mide desde que se marcó la efectiva anterior hasta el toque, no entre finales de series. No inicia ni modifica el contador, tampoco completa series. Las sesiones pausadas y esperas de más de 15 minutos se excluyen del análisis de intervalos marcados. El registro en directo distingue falta de margen puntual y bajadas locales o en varios grupos.

**8.4 · Inicio → Fatiga y seguimiento personal.** Considera 7 días de trabajo y recuperación, tendencias de 14 días y alertas recientes por ejercicio. Describe posibles frenos y muestra resultados posteriores. La descarga es orientativa: puedes marcar voluntariamente una fecha para contrastar registros anteriores y posteriores (28 días a cada lado). Se compara el total de reps y el RIR medio en A tras D frente a otra sesión, con al menos dos observaciones por grupo a igual equipo, objetivo y carga, y hasta siete días de separación. No se diagnostican lesiones ni se impone el calendario.

## Entreno 8.0–8.1 · orientación y consultas sin conexión

Se publican juntas en la 8.1, sin API, cuenta adicional ni descarga de modelos. La rutina 3+1, el cálculo de las cargas y el esquema V5 no cambian.

**8.0 · Mi objetivo.** Elige ganar músculo, mejorar fuerza, recomposición o mantenimiento y, si quieres, un grupo prioritario. Se guarda como preferencia opcional en `settings.coachFocus`, sin reemplazar el objetivo de texto. El balance móvil de 30 días separa las series principales realizadas (incluidas las parciales) de las tendencias comparables por equipo. Las medidas y el rendimiento no demuestran cambios de composición corporal.

La orientación para D tiene en cuenta las primeras cuatro semanas, el ciclo, A/B/C completas recientes, la agenda, el esfuerzo y la recuperación. Muestra volumen semanal y cuántas veces faltó margen en A después de D, sin inferir causalidad. No bloquea ni registra nada. En la vista previa, «¿Cuánto tiempo tienes?» propone una selección en el orden de la plantilla. Estima un minuto de preparación por ejercicio, 30 s por aproximación, 45 s por serie (90 s por pierna alternada en total) y los descansos de la plantilla. No altera el entrenamiento que se abre.

**8.1 · Mi entrenador.** En Inicio o durante una sesión, prueba «¿Cómo voy en press inclinado?», «¿Y qué peso uso?», «¿Qué músculos trabajo menos?», «¿Me conviene hacer D?», «¿He ganado fuerza?» o «35 min para la B». El clasificador local compara palabras y fragmentos con ejemplos en español. Las respuestas se calculan con los registros del dispositivo. No es un modelo generativo, no diagnostica ni modifica datos. Puede pedir aclaraciones o no entender una pregunta. El chat dura hasta volver a representar la vista; no se exporta.

## Entreno 7.7–7.9 · entrenador personal local

Las tres mejoras se entregan juntas en la web 7.9. El entrenamiento 3+1, los descansos, el temporizador y la selección flexible no se reprograman. No se envían sesiones a un servidor ni hay que vincular de nuevo las cargas. La aplicación conserva el esquema V5, las variantes, las copias y las equivalencias seguras anteriores. Los datos nuevos son opcionales; no se rellenan retroactivamente.

**7.7 · Evolución → Memoria del entrenador.** Al empezar a introducir la siguiente efectiva con objetivo visible, `mentor.js` conserva en `coachGoal` el peso, reps, RIR, equipo, tipo de propuesta y si se usó el botón de aceptar. Vaciar todos los valores de una serie pendiente retira la propuesta. Solo se evalúan efectivas confirmadas: las omitidas y las aproximaciones no generan resultados. Corregir una serie recalcula el resultado sin duplicar registros. Una carga distinta, una incidencia o un RIR no informado no cuentan como fallo. Es diferente de la simulación retrospectiva que ya existía.

Se modera un objetivo si los dos últimos intentos evaluables de esa posición, en días distintos de las ocho semanas anteriores, resultaron exigentes con el mismo peso, repeticiones propuestas, equipo y prescripción. No autoriza subidas extra. El perfil usa hasta seis días comparables y necesita al menos tres. Muestra las reps habituales por posición, la diferencia de primera a última, la separación entre días, el tiempo entre registros y la carga de trabajo previa del grupo principal. Solo contrasta medias con al menos dos días por grupo y sin inventar sensaciones, intervalos o una semana previa que falten. Son asociaciones, no causas.

**7.8 · Entrenamiento.** La tarjeta principal destaca la serie pendiente, el RIR, el descanso y la propuesta frente al trabajo de hoy y la referencia anterior. La técnica y las incidencias se pueden anotar por serie y corregir al editar el historial. Técnica mejorable o comprometida, recorrido incompleto, ayuda, molestia, fallo de agarre u otra máquina mantienen el trabajo realizado pero impiden usar ese ejercicio como referencia completa para progresar. Una molestia retira las propuestas de ese ejercicio, también en aproximaciones. Se moderan aumentos en ejercicios con músculos comunes si se registró una incidencia o se quedó por debajo del mínimo de reps y del RIR a la vez.

**7.9 · Inicio → Mapa de recuperación.** La ficha voluntaria añade sueño, estrés, motivación y tiempo disponible. El tiempo se contrasta con la duración habitual sin acortar descansos. Sueño malo y estrés alto juntos frenan subidas; no se supone que un campo vacío equivalga a buena recuperación. El mapa separa series principales e indirectas de los últimos siete días. Muestra horas desde el último trabajo y señales de esfuerzo y molestias registradas. Al comparar tendencias de 14 días distingue una bajada puntual de descensos repetidos en uno o varios grupos principales. Las sugerencias de descarga siguen siendo orientativas y nunca se aplican automáticamente. No se observa la técnica ni se diagnostican lesiones.

## Entreno 7.6 · análisis de cada sesión

Tras la primera efectiva aparece **Entrenador en directo**. Al cerrar, **Último entreno** muestra una prioridad en Inicio. En Historial, **Analizar esta sesión** reconstruye el balance con los datos guardados; al corregir una sesión se recalcula. Funciona sin conexión. No modifica la rutina, los objetivos de carga, los descansos ni el formato de datos.

El informe separa repeticiones y margen de esfuerzo (RIR) y muestra cuántas series evaluables encajan en cada objetivo. Los RIR opcionales o ausentes no se puntúan como fallos. Las aproximaciones se cuentan aparte. No se incluyen pendientes ni ejercicios omitidos. En búlgaras se comprueba el rango en ambas piernas y se compara la de menos repeticiones. Un intervalo corto entre pulsaciones no mide el descanso real.

Para comparar usa ejercicios completos con equipo identificado, prescripción idéntica, RIR y carga uniforme de días anteriores al inicio. Excluye vínculos manuales y datos futuros. Si cambia el peso, muestra la diferencia de carga sin comparar totales de reps. A igual peso distingue el cambio de margen por serie, dos dificultades en la misma serie y dos descensos consecutivos sin ganar margen. Con tres a seis referencias recientes añade las repeticiones habituales por posición. La recuperación registrada el día del cierre (hoy si está en curso) tiene prioridad. No interpreta técnica, causas médicas ni esfuerzo que no se haya registrado.

## Entreno 7.3–7.5 · recuperación, informes y equipo

**Entreno → Informes · semana y mes** (también en Evolución) compara el último resultado del periodo con días anteriores. Hay semana y mes actuales hasta hoy y semana y mes anteriores completos, según Madrid. Los totales incluyen las efectivas de sesiones parciales. Se distinguen las completas y parciales por letra y D nunca es obligatoria. Se muestran récords frente a pesos anteriores, avances, puntos que revisar y una prioridad. Los cálculos de `journal.js` se hacen en el dispositivo y no modifican sesiones ni programación.

Se comparan ejercicios completos de igual prescripción y equipo identificado, con RIR, en días distintos. Se valora el margen aunque no suban los kilos. Una bajada de reps a igual peso no es por sí sola una tendencia. Dos descensos consecutivos sin ganar margen marcan descenso repetido. Cuatro resultados con las mismas reps y RIR totales bajo el techo del rango indican posible estancamiento. Para sugerir valorar una descarga se buscan descensos repetidos en al menos dos ejercicios con resultados recientes (14 días) y al menos dos días de fatiga alta, energía baja o agujetas intensas en los últimos siete. Son avisos orientativos, no diagnósticos ni cambios automáticos del plan.

**Sesión → Ficha** aparece al identificar una variante concreta. `equipment.js` recuerda asiento, respaldo, agarre y lista opcional de pesos por ejercicio y equipo. Separa los kg con espacios (p. ej. `10 12,5 15`). Si hay lista, los botones +/− la recorren y se evitan sugerencias o repeticiones automáticas de pesos ausentes. No se redondean subidas al alza. En «Salto de carga», el salto observado se propone solo si el mínimo se repite y los demás son múltiplos en hasta doce días de cargas uniformes. Hay que guardarlo expresamente. Los pesos manuales se mantienen: antes de confirmar se avisa si faltan en la lista, duplican la referencia reciente o son un tercio o menos. El aviso también se aplica al cerrar la sesión y al guardar correcciones de efectivas del historial.

Las fichas se incluyen en el JSON V5 como ajuste opcional, sin migración. Puedes elegir una foto del álbum de Evolución. Solo se guarda su identificador en la ficha; para trasladar imágenes exporta el álbum aparte. Desvincular una foto no la borra. Si falta la imagen se conservan los demás ajustes.

## Entreno 7.2 · asesor local y semana flexible

En **Agenda → Organizar mis próximos 7 días** elige la disponibilidad y los minutos de cada día. Solo «Añadir a mi agenda» guarda la propuesta. Se añaden planes nuevos en fechas libres, sin reemplazar los existentes ni tocar las sesiones o el ciclo. Puedes calcular de nuevo después de saltarte un día: los planes vencidos no adelantan el entrenamiento real. El formulario es temporal; las fechas aceptadas permanecen en la agenda V5.

El planificador parte de la siguiente sesión, tiene en cuenta las citas pendientes y prioriza encajar las principales, sin proponer dos veces la misma letra en la ventana. D solo se propone si la pides, tras las cuatro primeras semanas y si hay espacio. Estima los minutos con la mediana de hasta seis sesiones completas del mismo tipo, sin pausas (60 min si no hay referencia). Evita sugerir hoy si la recuperación registrada lo desaconseja, y evita días contiguos con músculos coincidentes, incluidas efectivas parciales. Dos fechas de diferencia no garantizan 48 horas: se avisa para revisar el horario. La selección manual sigue disponible.

**Tu patrón** compara de tres a seis días recientes a igual peso, equipo identificado, prescripción y RIR registrado. Muestra medianas de reps por posición y el cambio medio entre sesiones. Si no hay margen de RIR y el ritmo es plano o negativo, o la serie ya supera su mediana sin margen, no se pide otra rep. Entre hasta doce días comparables se revisan los intentos del mismo salto. Dos fallos recientes de ese salto piden una tercera confirmación en el máximo antes de reintentarlo. No se inventan saltos ni se sube por encima del motor anterior.

En sesión se comparan solo efectivas de hoy confirmadas en orden, a igual peso y con RIR. El objetivo considera la caída habitual entre series. Dos o más series que suman al menos dos reps menos de lo habitual moderan los objetivos pendientes y frenan subidas en los ejercicios nuevos. Un intervalo corto entre registros es una pista, no una medición directa del descanso. Nada cambia el temporizador ni completa series.

En **Evolución → Por ejercicio → ¿Cómo encajan los objetivos en tu historial?** se simulan las reglas de 6.3 y las personales sobre el mismo historial anterior a cada día. Se parte del ejercicio, esquema y equipo elegidos, con saltos predeterminados y sin recuperación, ajustes actuales ni asociaciones manuales. Se consideran hasta 40 registros recientes del periodo por esquema; solo se puntúan ejercicios completos de carga uniforme con RIR y objetivos disponibles. Se distingue coincidencia de kilos de cumplimiento de reps y RIR a kilos comunes. Es una reconstrucción local sobre los registros disponibles, no prueba de que se siguiera un consejo ni de eficacia deportiva.

## Motor de sugerencias

Desde Entreno 6.1 se recuperan automáticamente registros de la rutina antigua cuando el tipo de ejercicio y el equipo son inequívocos. Se utiliza un catálogo de identificadores conocidos y etiquetas de variante originales, no similitudes de nombres. Las prescripciones distintas y las series parciales permiten recuperar una carga uniforme reciente como referencia prudente si las reps/RIR disponibles son compatibles, pero no justifican subir. Las exposiciones completas con equipo identificado y prescripción idéntica sí pueden participar en la progresión normal. No se convierte un peso muerto rumano en convencional, un curl sentado en tumbado, dominadas en jalón ni hack en sentadilla libre.

Los pesos sin identificación suficiente aparecen como «Historial sin comparar» en la ficha. En Evolución → Recuperar pesos anteriores puedes confirmar todos los registros que correspondan a un grupo del mismo ejercicio y equipo original en una sola acción. No se sobrescriben asociaciones anteriores de otro equipo; se pueden desvincular por grupo. Si solo existe un equipo fijo en la plantilla del 3+1 y faltaba su etiqueta, la referencia se marca como inferida. Las asociaciones explícitas y las inferencias no autorizan subidas ni se usan para planear aumentos de reps. No se modifican los entrenamientos originales.

Cuando un ejercicio tiene dos o tres series según la sesión, la app separa sus objetivos. Un resultado completo intermedio con otra prescripción, igual carga, reps en rango y RIR suficiente no sustituye las dos exposiciones necesarias para subir.

La tendencia compara repeticiones totales en hasta ocho días de igual carga, equipo y prescripción, con pausas de hasta 21 días entre muestras. La confianza es baja con pocos datos, RIR incompleto o pausa prolongada, media desde dos días y alta desde cuatro con RIR. Tres totales iguales indican estabilidad, no necesariamente un problema. El informe semanal separa récords históricos de la primera referencia.

En sesión, ajusta kg con el salto del equipo y repeticiones por lado; el primer + de reps parte del mínimo. Repetir peso copia solo kg del mismo equipo en una serie vacía. La estimación de fin usa el porcentaje de efectivas pendientes y la mediana superior de hasta seis sesiones completas del mismo día (60 minutos si no hay registros válidos). La calculadora reparte discos simétricamente por lado, sin límite de unidades, e indica si falta peso.

En Inicio y en la ficha del entrenamiento puedes ver el objetivo de la primera serie si repites el equipo indicado. Se prioriza el equipo habitual por número de días registrados (desempate por fecha más reciente). Durante el entrenamiento, confirma el equipo de hoy con un toque o escribe su nombre en «Variante y descansos». La última carga anotada sigue visible aunque falte la variante; solo las efectivas comparables sirven para calcular objetivos. Elegir otro equipo no reasigna las series ya anotadas.

- Si hay margen y se ha registrado el RIR, intenta sumar una repetición en la serie con menos reps sin salir del rango. En unilaterales cuenta el lado con menos reps. Si usaste cargas distintas se muestran las referencias por serie, sin proponer subidas.
- Para subir hacen falta dos exposiciones completas en fechas distintas, separadas por un máximo de 21 días, la última hace 21 días o menos. Misma prescripción y carga, todas las series en el máximo y RIR compatible. La técnica la valoras tú; la app no la mide. Si bajan las reps a igual peso, falta RIR, hay trabajo incompleto o han pasado más de tres semanas, no se propone subir.
- Si dos exposiciones comparables quedan por debajo del mínimo de reps o de RIR, se puede sugerir bajar un salto. Durante la sesión se recalcula al confirmar cada efectiva: se toma como referencia lo hecho hoy y se puede proponer bajar ya tras una serie demasiado exigente. No se combinan variantes ni se propone aumentar el peso dentro del ejercicio.

El salto base parte de los ajustes de tren superior/inferior: máximo predeterminado de 1 kg en aislamientos, 2,5 kg en multiarticulares y 5 kg en básicos inferiores con barra. En «Salto de carga» puedes indicar el incremento real por ejercicio y equipo. No se propone un salto superior al 5 %. El solapamiento muscular en las últimas 48 horas, la fatiga elevada, poca energía, agujetas intensas o molestias frenan la subida; la percepción izquierda de fatiga se aplica en tren inferior. Ante molestias articulares no se propone una carga, ni siquiera en las aproximaciones.

Aceptar una propuesta copia **solo el peso** en la primera efectiva pendiente y únicamente si está vacía. Si has empezado a editarla no se sobrescribe ni se salta a otra. Puedes modificar o ignorar cualquier propuesta. Nunca se marcan reps, RIR ni series como realizados al aceptar.

## Datos

El registro se guarda en `localStorage`. No se envían datos personales a servicios externos. La exportación JSON de Ajustes permite trasladarlos a otro dispositivo, no sincronizarlos ni fusionarlos. Se recuerda la última descarga solicitada y se sugiere otra al cabo de siete días; esto no acredita que el archivo se haya conservado. El historial avisa de posibles duplicados y permite restaurar sesiones de la papelera. Borrado general e importación guardan primero una copia local numerada. Las copias del navegador no protegen ante la pérdida del dispositivo o la eliminación de sus datos.

**Evolución** incluye medidas, medias semanales, objetivo personal, carga relativa (último peso corporal registrado en los siete días anteriores o el mismo día) y un álbum local separado. Las fotos se reducen y recodifican a JPEG en IndexedDB (`entreno-3p1-album`). Se exportan e importan por separado, sin reemplazar fotos ni aceptar una importación parcial. El álbum permanece al importar o reiniciar entrenos; se pueden eliminar fotos individualmente. Los archivos exportados no están cifrados. IndexedDB, localStorage y CacheStorage comparten origen con otros proyectos del mismo dominio: las cachés usan el prefijo `entreno-3p1-static-`; los nombres no son una barrera de seguridad entre páginas del mismo origen.

El formato actual es `schemaVersion: 5`. Mantiene `entreno.data` y añade dos colecciones independientes (`plans` y `wellness`) y ajustes opcionales de equipo. La lectura no escribe. Antes de la primera escritura sobre V1–V4 se conserva el texto original. Para V1–V3 se reutiliza la copia previa al 3+1 si ya contiene exactamente ese texto; en los demás casos se guarda en `entreno.backup.before-adaptive` (numerado si ya existe otro). Se mantienen las copias anteriores a 3+1 y todas las de importación. Cada importación confirmada respalda el estado previo sin sobrescribir copias diferentes. Desde Ajustes se pueden descargar. Si no hay espacio, el original no se reemplaza.

La importación acepta V1–V5. V1/V2 migran sus series a efectivas. V3/V4 mantienen los registros históricos y las sesiones activas; no se rellenan variantes, RIR, sensaciones ni fechas previstas. Las plantillas antiguas siguen disponibles para terminar una sesión activa. Solo los días 3+1 participan en el ciclo. Una exportación nueva es V5; una instalación antigua no puede leer las nuevas colecciones.

Las pruebas de datos y del ciclo se ejecutan con `node verify-v3.mjs`. Aceptan también rutas de copias JSON para comprobar la migración en memoria. Las pruebas de interfaz se ejecutan con `node verify-browser.mjs chrome msedge` usando Playwright Core y los navegadores locales. La variable opcional `PLAYWRIGHT_ENTRY` permite usar una instalación externa del módulo. Cada escenario utiliza un perfil temporal y archivos de entrenamiento sintéticos.
