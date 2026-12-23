"use strict";

// Fuente única de verdad. Aproximaciones y series efectivas son datos distintos.
const warmup = (loadLabel, targetLoadPercent, targetReps, restSeconds, options = {}) => ({
  loadLabel, targetLoadPercent, targetReps: String(targetReps), restSeconds, ...options
});
const working = (minReps, maxReps, targetRir) => ({ minReps, maxReps, targetRir: String(targetRir) });

// Solo para reanudar sesiones anteriores con sus opciones originales.
const legacyProgram = {
  microcycle: ["Push", "Pull", "Pierna A", "Descanso", "Upper", "Descanso", "Pierna B", "Descanso"],
  days: [
    { id: "push", number: 1, name: "PUSH", group: "upper", subtitle: "Pecho · hombro · tríceps", exercises: [
      { id: "press-inclinado", name: "Press inclinado en multipower o barra", warmupSets: [
        warmup("40%", 40, 8, 60), warmup("60%", 60, 5, 90), warmup("75%", 75, 3, 90), warmup("85–90%", 87.5, 1, 150)
      ], workingSets: [working(6, 10, 2), working(6, 10, 1), working(6, 10, 1)], restSeconds: 180, transitionRestSeconds: 240, note: "" },
      { id: "press-plano-mancuernas", name: "Press plano con mancuernas o máquina", warmupSets: [warmup("65%", 65, 5, 90)], workingSets: [working(8, 12, 2), working(8, 12, 1)], restSeconds: 150, transitionRestSeconds: 180, note: "" },
      { id: "press-hombro", name: "Press de hombro con mancuernas o máquina", warmupSets: [warmup("65%", 65, 5, 90)], workingSets: [working(8, 12, 2), working(8, 12, 1)], restSeconds: 150, transitionRestSeconds: 150, note: "" },
      { id: "aperturas-polea", name: "Aperturas en polea", warmupSets: [warmup("Carga ligera", null, 8, 60, { optional: true })], workingSets: [working(10, 15, 1), working(10, 15, "0-1")], restSeconds: 90, transitionRestSeconds: 120, note: "" },
      { id: "elevaciones-laterales-polea", name: "Elevaciones laterales en polea o mancuerna", warmupSets: [warmup("Carga ligera", null, 8, 60, { optional: true })], workingSets: [working(12, 20, 2), working(12, 20, 1), working(12, 20, "0-1")], restSeconds: 90, transitionRestSeconds: 120, note: "" },
      { id: "extension-triceps-cabeza", name: "Extensión de tríceps sobre la cabeza", warmupSets: [warmup("Carga ligera", null, 8, 60)], workingSets: [working(10, 15, 1), working(10, 15, "0-1")], restSeconds: 90, transitionRestSeconds: 90, note: "" },
      { id: "jalon-triceps", name: "Jalón de tríceps", warmupSets: [], workingSets: [working(10, 15, 1), working(10, 15, "0-1")], restSeconds: 90, transitionRestSeconds: 90, note: "" }
    ]},
    { id: "pull", number: 2, name: "PULL", group: "upper", subtitle: "Espalda · bíceps", exercises: [
      { id: "dominadas-jalon", name: "Dominadas o jalón al pecho", warmupSets: [], warmupVariants: [
        { id: "jalon", label: "Jalón al pecho", sets: [warmup("40%", 40, 8, 60), warmup("60%", 60, 5, 90), warmup("75%", 75, "2-3", 150)] },
        { id: "dominadas", label: "Dominadas", sets: [warmup("Retracciones escapulares o jalón ligero", null, "6-8", 60), warmup("Dominadas asistidas / fáciles", null, "3-4", 120)] }
      ], workingSets: [working(6, 10, 2), working(6, 10, 1), working(6, 10, 1)], restSeconds: 180, transitionRestSeconds: 240, note: "" },
      { id: "remo-pecho", name: "Remo con pecho apoyado o T-Bar", warmupSets: [warmup("55%", 55, 5, 75), warmup("75%", 75, "2-3", 120)], workingSets: [working(8, 12, 2), working(8, 12, 1), working(8, 12, 1)], restSeconds: 180, transitionRestSeconds: 210, note: "" },
      { id: "jalon-unilateral", name: "Jalón unilateral", warmupSets: [warmup("Carga ligera", null, "5 por lado", 60)], workingSets: [working(10, 15, 2), working(10, 15, 1)], restSeconds: 120, transitionRestSeconds: 150, note: "" },
      { id: "pajaros", name: "Reverse pec deck o pájaros", warmupSets: [warmup("Carga ligera", null, 8, 60)], workingSets: [working(12, 20, 2), working(12, 20, 1), working(12, 20, "0-1")], restSeconds: 90, transitionRestSeconds: 150, note: "" },
      { id: "curl-predicador", name: "Curl predicador", warmupSets: [warmup("Carga ligera", null, 6, 60)], workingSets: [working(8, 12, 1), working(8, 12, "0-1")], restSeconds: 120, transitionRestSeconds: 150, note: "" },
      { id: "curl-inclinado", name: "Curl inclinado con mancuernas", warmupSets: [warmup("Carga muy ligera", null, 5, 60)], workingSets: [working(10, 15, 1), working(10, 15, "0-1")], restSeconds: 90, transitionRestSeconds: 90, note: "" }
    ]},
    { id: "pierna-a", number: 3, name: "PIERNA A", group: "lower", subtitle: "CUÁDRICEPS", preSessionNote: "Opcional: 5–8 minutos de bici o cinta suave antes de entrenar.", exercises: [
      { id: "hack-squat", name: "Hack squat o sentadilla", warmupSets: [warmup("35%", 35, 8, 60), warmup("55%", 55, 5, 90), warmup("72–75%", 73.5, 3, 90), warmup("85%", 85, "1-2", 180, { minRestSeconds: 150 })], workingSets: [working(6, 10, 3), working(6, 10, 2), working(6, 10, 2)], restSeconds: 180, transitionRestSeconds: 240, note: "" },
      { id: "prensa", name: "Prensa", warmupSets: [warmup("50%", 50, 5, 75), warmup("75%", 75, 2, 120, { optional: true })], workingSets: [working(10, 15, 3), working(10, 15, 2)], restSeconds: 180, transitionRestSeconds: 180, note: "" },
      { id: "extension-cuadriceps", name: "Extensión de cuádriceps", warmupSets: [warmup("Carga ligera", null, 8, 60)], workingSets: [working(12, 15, 2), working(12, 15, 1)], restSeconds: 120, transitionRestSeconds: 150, note: "" },
      { id: "curl-femoral-a", name: "Curl femoral", warmupSets: [warmup("40–50%", 45, 6, 90)], workingSets: [working(10, 15, 3), working(10, 15, 2)], restSeconds: 120, transitionRestSeconds: 150, note: "" },
      { id: "gemelo-a", name: "Gemelo", warmupSets: [warmup("Carga ligera", null, 8, 60)], workingSets: [working(8, 15, 2), working(8, 15, 1), working(8, 15, 1)], restSeconds: 120, transitionRestSeconds: 90, note: "" },
      { id: "abdominal", name: "Abdominal", warmupSets: [], workingSets: [working(10, 20, 2), working(10, 20, 1), working(10, 20, 1)], restSeconds: 90, transitionRestSeconds: 90, note: "" }
    ]},
    { id: "upper", number: 4, name: "UPPER", group: "upper", subtitle: "TORSO COMPLETO", exercises: [
      { id: "press-plano-barra", name: "Press plano con barra o máquina", warmupSets: [warmup("40%", 40, 8, 60), warmup("60%", 60, 5, 90), warmup("75%", 75, 3, 90), warmup("85–90%", 87.5, 1, 150)], workingSets: [working(6, 10, 2), working(6, 10, 1), working(6, 10, 1)], restSeconds: 180, transitionRestSeconds: 210, note: "" },
      { id: "jalon-neutro", name: "Jalón neutro cerrado/medio al pecho", warmupSets: [warmup("50%", 50, 6, 60), warmup("75%", 75, 3, 120)], workingSets: [working(8, 12, 2), working(8, 12, 1), working(8, 12, 1)], restSeconds: 150, transitionRestSeconds: 180, note: "" },
      { id: "fondos-paralelas", name: "Fondos en paralelas", warmupSets: [], warmupVariants: [
        { id: "peso-corporal", label: "Peso corporal", sets: [warmup("Fondos asistidos / serie muy fácil", null, "4-5", 90)] },
        { id: "lastrados", label: "Lastrados", sets: [warmup("Peso corporal", null, "4-5", 90), warmup("50% del lastre efectivo", 50, "2-3", 120)] }
      ], workingSets: [working(6, 10, 2), working(6, 10, 1)], restSeconds: 180, transitionRestSeconds: 180, note: "" },
      { id: "remo-unilateral", name: "Remo unilateral o máquina", warmupSets: [warmup("Carga ligera", null, 5, 60)], workingSets: [working(10, 15, 2), working(10, 15, 1)], restSeconds: 120, transitionRestSeconds: 120, note: "" },
      { id: "elevaciones-laterales", name: "Elevaciones laterales", warmupSets: [warmup("Carga ligera", null, 8, 60, { optional: true })], workingSets: [working(12, 20, 2), working(12, 20, 1), working(12, 20, "0-1")], restSeconds: 90, transitionRestSeconds: 120, note: "" },
      { id: "curl-cable", name: "Curl de bíceps en cable o mancuerna", warmupSets: [warmup("Carga ligera", null, 5, 60)], workingSets: [working(10, 15, 1), working(10, 15, "0-1")], restSeconds: 90, transitionRestSeconds: 90, note: "" },
      { id: "extension-triceps-polea", name: "Extensión de tríceps en polea", warmupSets: [warmup("Carga ligera", null, 5, 60, { optional: true })], workingSets: [working(10, 15, 1), working(10, 15, "0-1")], restSeconds: 90, transitionRestSeconds: 90, note: "" }
    ]},
    { id: "pierna-b", number: 5, name: "PIERNA B", group: "lower", subtitle: "POSTERIOR", exercises: [
      { id: "peso-muerto-rumano", name: "Peso muerto rumano", warmupSets: [warmup("30%", 30, 6, 60), warmup("50%", 50, 5, 75), warmup("70%", 70, 3, 90), warmup("85%", 85, "1-2", 180, { minRestSeconds: 150 })], workingSets: [working(6, 10, 3), working(6, 10, 2)], restSeconds: 180, transitionRestSeconds: 240, note: "", info: "Las aproximaciones preparan el patrón sin buscar fatiga. Mantén todas muy lejos del fallo." },
      { id: "sentadilla-bulgara", name: "Sentadilla búlgara", warmupSets: [warmup("Peso corporal o carga ligera", null, "5 por pierna", 90)], workingSets: [working(8, 12, 3), working(8, 12, 2)], restSeconds: 180, transitionRestSeconds: 210, note: "Repeticiones por pierna" },
      { id: "prensa-pies-altos", name: "Prensa con pies medios/altos", warmupSets: [warmup("50–60%", 55, 5, 90)], workingSets: [working(10, 15, 3), working(10, 15, 2)], restSeconds: 180, transitionRestSeconds: 180, note: "" },
      { id: "gemelo-b", name: "Gemelo", warmupSets: [warmup("Carga ligera", null, 8, 60)], workingSets: [working(10, 15, 2), working(10, 15, 1), working(10, 15, 1)], restSeconds: 120, transitionRestSeconds: 120, note: "" },
      { id: "aductor", name: "Aductor en máquina", warmupSets: [warmup("Carga ligera", null, 8, 60)], workingSets: [working(10, 15, 2), working(10, 15, 1)], restSeconds: 90, transitionRestSeconds: 90, note: "" }
    ]}
  ]
};

const light = (reps = 6) => [warmup("Carga ligera", null, reps, 60)];
const ramp = () => [warmup("40%", 40, 8, 60), warmup("60%", 60, 5, 90), warmup("75%", 75, 3, 90), warmup("85%", 85, 1, 150)];
const shortRamp = () => [warmup("50%", 50, 6, 60), warmup("75%", 75, 3, 90)];
function exercise(key, name, count, min, max, rir, rest, warmupSets, options = {}) {
  return {
    id: "3p1-" + key, name, restSeconds: rest, transitionRestSeconds: rest, warmupSets,
    workingSets: Array.from({ length: count }, () => working(min, max, rir)), ...options
  };
}
const pressOptions = { variants: ["Barra", "Máquina", "Mancuernas"] };
const flatPressOptions = { variants: ["Máquina", "Mancuernas"] };
const curlTumbado = () => exercise("curl-tumbado", "Curl femoral tumbado", 2, 10, 15, 2, 120, light(), { group: "lower" });
const laterales = () => exercise("laterales", "Elevaciones laterales", 2, 12, 20, "1-2", 90, light(8), { variants: ["Mancuernas", "Polea"] });
const workoutProgram = { days: [
  { id: "3p1-a", letter: "A", name: "Torso completo", subtitle: "Hipertrofia equilibrada del tren superior · ≈60 min", group: "upper", exercises: [
    exercise("inclinado", "Press inclinado", 3, 6, 10, 2, 150, ramp(), pressOptions),
    exercise("jalon", "Jalón al pecho", 3, 6, 10, 2, 150, shortRamp()),
    exercise("plano", "Press plano", 2, 8, 12, 2, 150, shortRamp(), flatPressOptions),
    exercise("remo-apoyado", "Remo con pecho apoyado", 2, 8, 12, 2, 150, light()),
    laterales(), exercise("predicador", "Curl predicador", 2, 8, 12, "1-2", 90, light()),
    exercise("triceps-cabeza", "Extensión de tríceps sobre la cabeza", 2, 10, 15, "1-2", 90, light())
  ]},
  { id: "3p1-b", letter: "B", name: "Pierna", subtitle: "Énfasis cuádriceps · fuerza en sentadilla", group: "lower", exercises: [
    exercise("sentadilla", "Sentadilla libre con barra", 2, 5, 8, 3, 180, ramp(), { restMax: 240, thirdSet: true, variants: ["Barra libre"] }),
    curlTumbado(), exercise("prensa", "Prensa de piernas", 2, 10, 15, 2, 150, shortRamp()),
    exercise("extension-cuadriceps", "Extensión de cuádriceps", 2, 10, 15, "1-2", 90, light()),
    exercise("abdominales", "Abdominales", 2, 10, 20, "No obligatorio", 60, [], { restMax: 90 }),
    exercise("gemelos", "Elevación de gemelos", 2, 10, 15, "1-2", 90, light())
  ]},
  { id: "3p1-c", letter: "C", name: "Full Body", subtitle: "Énfasis posterior · fuerza global · ≈60 min", group: "upper", exercises: [
    exercise("peso-muerto", "Peso muerto convencional", 2, 4, 6, 3, 180, ramp(), { restMax: 240, variants: ["Barra desde el suelo"], group: "lower" }),
    exercise("plano", "Press plano", 3, 8, 12, 2, 150, ramp(), flatPressOptions),
    exercise("bulgara", "Sentadilla búlgara", 2, 8, 12, "2-3", 150, light("5 por pierna"), { perLeg: true, note: "Repeticiones por pierna", group: "lower" }),
    curlTumbado(), exercise("remo-maquina", "Remo en máquina", 2, 8, 12, 2, 150, light()),
    exercise("reverse", "Reverse pec deck", 2, 12, 20, "1-2", 90, light(8))
  ]},
  { id: "3p1-d", letter: "D", name: "Complementario", subtitle: "Volumen adicional según disponibilidad y recuperación", optional: true, group: "upper", exercises: [
    exercise("press-hombro", "Press de hombro", 2, 8, 12, 2, 150, ramp(), pressOptions),
    exercise("jalon-alternativo", "Jalón al pecho, agarre alternativo", 2, 10, 12, 2, 120, shortRamp()),
    laterales(), exercise("curl-biceps", "Curl de bíceps", 2, 8, 12, "1-2", 90, light()),
    exercise("extension-triceps", "Extensión de tríceps", 2, 10, 15, "1-2", 90, light()),
    exercise("gemelos-abdominales", "Gemelos o abdominales", 2, 10, 20, "1-2, si procede", 90, light(), { variants: ["Gemelos", "Abdominales"], group: "lower" })
  ]}
] };

function programWarmups(exercise) { return exercise.warmupVariants?.[0]?.sets || exercise.warmupSets; }
function validateWorkoutProgram(program) {
  const exercises = program.days.flatMap(day => day.exercises);
  for (const day of program.days) {
    if (new Set(day.exercises.map(ex => ex.id)).size !== day.exercises.length) throw new Error("Ejercicio duplicado en " + day.name);
  }
  exercises.forEach(exercise => {
    if (!Array.isArray(exercise.warmupSets) || !Array.isArray(exercise.workingSets) || !exercise.workingSets.length) throw new Error(`Estructura incompleta en ${exercise.id}.`);
    [...exercise.warmupSets, ...(exercise.warmupVariants || []).flatMap(variant => variant.sets)].forEach(set => {
      if (!validPositive(set.restSeconds, 0) || !set.targetReps) throw new Error(`Aproximación inválida en ${exercise.id}.`);
    });
    if (!validPositive(exercise.restSeconds, 0) || !validPositive(exercise.transitionRestSeconds, 0)) throw new Error(`Descanso inválido en ${exercise.id}.`);
  });
}

const SCHEMA_VERSION = 5;
const STORAGE_KEY = "entreno.data";
const BACKUP_KEY = "entreno.backup.before-3p1";
const ADAPTIVE_BACKUP = "entreno.backup.before-adaptive";
const IMPORT_BACKUP_KEY = "entreno.backup.before-import";
const defaults = () => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { sound: false, vibration: true, upperIncrement: 2.5, lowerIncrement: 5 },
  activeSession: null,
  history: [], plans: [], wellness: []
});

const storage = {
  readError: "",
  lastRaw: null,
  needsBackup: false,
  validate(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("El archivo no contiene un objeto válido.");
    if (![1, 2, 3, 4, SCHEMA_VERSION].includes(data.schemaVersion)) throw new Error(`Versión de datos incompatible (${data.schemaVersion ?? "desconocida"}).`);
    if (!data.settings || typeof data.settings !== "object" || !Array.isArray(data.history)) throw new Error("Faltan secciones obligatorias.");
    const clean = defaults();
    if (data.schemaVersion === 5) {
      Insights.validateExtras(data);
      clean.plans = structuredClone(data.plans);
      clean.wellness = structuredClone(data.wellness);
    }
    clean.settings = {
      ...structuredClone(data.settings),
      sound: Boolean(data.settings.sound), vibration: data.settings.vibration !== false,
      upperIncrement: validPositive(data.settings.upperIncrement, 2.5),
      lowerIncrement: validPositive(data.settings.lowerIncrement, 5)
    };
    const recycle=validateTracking(clean.settings);
    const sessions = [...data.history,...(data.activeSession==null?[]:[data.activeSession]),...recycle];
    if (!sessions.every(isValidSession)) throw new Error("Hay una sesión ilegible. Se conserva la copia original.");
    if (new Set(sessions.map(s => s.id)).size !== sessions.length) throw new Error("Hay identificadores de sesión duplicados. Se conserva el original.");
    const modern = data.schemaVersion >= 3;
    const archived=new Set(recycle);
    for (const session of sessions) {
      if (!session.exercises.every(ex => ex && typeof ex.id === "string" && Array.isArray(modern || archived.has(session) ? ex.workingSets : ex.sets) &&
          (ex.warmupSets == null || Array.isArray(ex.warmupSets)) &&
          [...(ex.workingSets || ex.sets), ...(ex.warmupSets || [])].every(set => set && typeof set === "object"))) {
        throw new Error("Las series de una sesión son ilegibles.");
      }
    }
    clean.history = modern ? structuredClone(data.history) : data.history.map(session => normalizeSession(session, false));
    clean.activeSession = data.activeSession ? (modern ? structuredClone(data.activeSession) : normalizeSession(data.activeSession, true)) : null;
    if (clean.activeSession && modern) {
      for (const ex of clean.activeSession.exercises) ex.warmupSets ??= [];
      clean.activeSession.timer ??= { status: "idle" };
    }
    return clean;
  },
  load() {
    this.readError = "";
    this.needsBackup = false;
    try {
      this.lastRaw = localStorage.getItem(STORAGE_KEY);
      if (this.lastRaw === null) return defaults();
      const data = JSON.parse(this.lastRaw);
      this.needsBackup = data.schemaVersion < SCHEMA_VERSION ? data.schemaVersion : false;
      return this.migrate(data);
    } catch (error) {
      this.readError = String(error.message);
      return defaults(); // La pantalla de recuperación bloquea el entrenamiento y las escrituras.
    }
  },
  save(data, importing = false, optional = false) {
    try {
      if (this.readError && !importing) throw new Error(this.readError);
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== this.lastRaw) throw new Error("Los datos cambiaron en otra pestaña. Recarga antes de continuar.");
      if (raw !== null && this.needsBackup && this.needsBackup < 4 && localStorage.getItem(BACKUP_KEY) === null) localStorage.setItem(BACKUP_KEY, raw);
      const needsAdaptiveCopy=this.needsBackup && (this.needsBackup===4 || localStorage.getItem(BACKUP_KEY)!==raw);
      for (const prefix of [needsAdaptiveCopy && ADAPTIVE_BACKUP, importing && IMPORT_BACKUP_KEY].filter(Boolean)) {
        if (raw === null) continue;
        let key = prefix;
        for (let n = 2; localStorage.getItem(key) !== null; n++) {
          if (localStorage.getItem(key) === raw) break;
          key = prefix + "." + n;
        }
        if (localStorage.getItem(key) === null) localStorage.setItem(key, raw);
      }
      const json = JSON.stringify(data);
      localStorage.setItem(STORAGE_KEY, json);
      this.lastRaw = json;
      this.needsBackup = false;
      this.readError = "";
      return true;
    } catch (error) {
      if (optional && (["QuotaExceededError","NS_ERROR_DOM_QUOTA_REACHED"].includes(error.name) || [22,1014].includes(error.code))) {
        notify("No se guardó el cambio. Falta espacio; exporta una copia. Tu sesión se conserva.");
        return false;
      }
      this.readError = error.message;
      renderRecovery();
      return false;
    }
  },
  migrate(data) { return this.validate(data); },
  export(data) { return JSON.stringify(data, null, 2); },
  import(text) { return this.validate(JSON.parse(text)); },
  clear() {
    localStorage.removeItem(STORAGE_KEY);
    this.lastRaw = null;
    this.needsBackup = false;
  }
};

function validPositive(value, fallback) { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : fallback; }
function isValidSession(s) { return Boolean(s && typeof s === "object" && typeof s.id === "string" && typeof s.dayId === "string" && Array.isArray(s.exercises)); }
function inferredExerciseStatus(exercise) {
  if (exercise.status === "skipped") return "skipped";
  const sets = exercise.workingSets || exercise.sets || [];
  if (sets.length && sets.every(set => set.completed)) return "completed";
  if (sets.some(set => set.completed)) return "active";
  return "pending";
}
function normalizeSession(session, active) {
  const clean = structuredClone(session);
  const programDay = dayById(clean.dayId) || legacyProgram.days.find(day => day.id === clean.dayId);
  clean.exercises.forEach(exercise => {
    const programExercise = programDay?.exercises.find(item => item.id === exercise.id);
    const legacySets = Array.isArray(exercise.sets) ? exercise.sets : [];
    const sourceWorkingSets = Array.isArray(exercise.workingSets) ? exercise.workingSets : legacySets;
    exercise.workingSets = sourceWorkingSets.map((set, index) => ({
      ...set,
      number: Number.isInteger(set.number) ? set.number : index + 1,
      minReps: Number(set.minReps ?? exercise.minReps ?? programExercise?.workingSets[index]?.minReps ?? 0),
      maxReps: Number(set.maxReps ?? exercise.maxReps ?? programExercise?.workingSets[index]?.maxReps ?? 0),
      weight: set.weight ?? "", reps: set.reps ?? "", targetRir: String(set.targetRir ?? ""), actualRir: set.actualRir ?? "",
      completed: Boolean(set.completed), completedAt: set.completed ? (set.completedAt || null) : null
    }));
    exercise.warmupSets = (Array.isArray(exercise.warmupSets) ? exercise.warmupSets : []).map((set, index) => {
      const status = ["pending", "completed", "skipped"].includes(set.status) ? set.status : (set.completed ? "completed" : "pending");
      return { ...set, number: Number.isInteger(set.number) ? set.number : index + 1, weight: set.weight ?? "", reps: set.reps ?? "", targetReps: String(set.targetReps ?? ""),
        restSeconds: validPositive(set.restSeconds, exercise.restSeconds || programExercise?.restSeconds || 90), status, completed: status === "completed", completedAt: status === "completed" ? (set.completedAt || null) : null, skippedByExercise: Boolean(set.skippedByExercise) };
    });
    delete exercise.sets;
    exercise.restSeconds = validPositive(exercise.restSeconds, programExercise?.restSeconds || 90);
    exercise.transitionRestSeconds = validPositive(exercise.transitionRestSeconds, exercise.restSeconds);
    exercise.status = inferredExerciseStatus(exercise);
  });
  if (active) {
    const available = clean.exercises.findIndex(exercise => !["completed", "skipped"].includes(exercise.status));
    if (!Number.isInteger(clean.currentExercise) || !clean.exercises[clean.currentExercise] || ["completed", "skipped"].includes(clean.exercises[clean.currentExercise].status)) clean.currentExercise = available;
    const current = clean.exercises[clean.currentExercise];
    if (current?.status === "pending") current.status = "active";
  }
  const timer = clean.timer || {};
  const timerExercise = clean.exercises[timer.exerciseIndex];
  timer.status = ["running", "paused", "finished", "idle"].includes(timer.status) ? timer.status : "idle";
  timer.kind = timer.status === "idle" ? null : (["warmup", "between-exercises"].includes(timer.kind) ? timer.kind : "between-sets");
  timer.durationMs = Number.isFinite(timer.durationMs) ? timer.durationMs : 0;
  timer.remainingMs = Number.isFinite(timer.remainingMs) ? timer.remainingMs : 0;
  timer.endTimestamp = Number.isFinite(timer.endTimestamp) ? timer.endTimestamp : null;
  timer.exerciseIndex = Number.isInteger(timer.exerciseIndex) ? timer.exerciseIndex : null;
  timer.exerciseName = timer.exerciseName || timerExercise?.name || "";
  timer.warmupIndex = timer.kind === "warmup" && Number.isInteger(timer.warmupIndex) ? timer.warmupIndex : null;
  timer.nextSetLabel = timer.kind === "warmup" ? (timer.nextSetLabel || "") : "";
  if (timer.kind === "between-exercises") {
    const namedIndex = clean.exercises.findIndex(exercise => exercise.name === timer.nextExerciseName && exercise.status !== "skipped");
    timer.nextExerciseIndex = Number.isInteger(timer.nextExerciseIndex) && clean.exercises[timer.nextExerciseIndex]?.status !== "skipped" ? timer.nextExerciseIndex : (namedIndex >= 0 ? namedIndex : clean.currentExercise);
    timer.nextExerciseName = clean.exercises[timer.nextExerciseIndex]?.name || "";
  } else { timer.nextExerciseIndex = null; timer.nextExerciseName = ""; }
  clean.timer = timer;
  return clean;
}
function uid() { return `${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`; }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c])); }
function formatTime(seconds) { const s = Math.max(0, Math.ceil(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function formatDate(iso) { const d=new Date(iso); return iso!=null && Number.isFinite(+d) ? new Intl.DateTimeFormat("es-ES", { timeZone:"Europe/Madrid", dateStyle: "medium", timeStyle: "short" }).format(d) : "Fecha desconocida"; }
function durationText(ms) { const mins = Math.max(1, Math.round(ms / 60000)); return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`; }

validateWorkoutProgram(workoutProgram);
let state = storage.load();
function sessionRoute(otherwise = "home") {
  return state.activeSession ? (state.activeSession.pausedAt ? "home" : "session") : otherwise;
}
let route = sessionRoute();
let selectedDayId = null;
let editingHistoryId = null;
let historyDraft = null;
let timerInterval = null;
let timerAudioContext = null;
let toastTimeout = null;
const main = document.querySelector("#main-content");
const timerDock = document.querySelector("#timer-dock");

function persist() { return storage.save(state); }
function notify(message) {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  toast.textContent = message; toast.classList.add("show");
  clearTimeout(toastTimeout); toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
}
function dayById(id) { return workoutProgram.days.find(day => day.id === id); }
function activeDay() {
  const s = state.activeSession;
  return s && (dayById(s.dayId) || legacyProgram.days.find(day => day.id === s.dayId) || { name: s.dayName, group: s.group, exercises: [] });
}
function exerciseStatus(exercise) { return ["pending", "active", "completed", "skipped"].includes(exercise?.status) ? exercise.status : inferredExerciseStatus(exercise); }
function completedSetCount(s) { return s.exercises.reduce((n, exercise) => exerciseStatus(exercise) === "skipped" ? n : n + exercise.workingSets.filter(set => set.completed).length, 0); }
function totalSetCount(s) { return s.exercises.reduce((n, exercise) => n + exercise.workingSets.length, 0); }
function sessionResult(s) {
  const total = totalSetCount(s);
  return total > 0 && completedSetCount(s) === total ? "complete" : "partial";
}
function sessionDuration(s) {
  const end = s.pausedAt || (s.finishedAt ? Date.parse(s.finishedAt) : Date.now());
  return durationText(end - Date.parse(s.startedAt) - (s.pausedMs || 0));
}
function nextAvailableExercise(session, afterIndex, wrap = false) {
  const available = (_, index) => index > afterIndex && !["completed", "skipped"].includes(exerciseStatus(session.exercises[index]));
  let index = session.exercises.findIndex(available);
  if (index < 0 && wrap) index = session.exercises.findIndex((exercise, i) => i !== afterIndex && !["completed", "skipped"].includes(exerciseStatus(exercise)));
  return index;
}
function makeExerciseCurrent(session, index) {
  if (index < 0 || !session.exercises[index]) return;
  session.currentExercise = index;
  if (exerciseStatus(session.exercises[index]) === "pending") session.exercises[index].status = "active";
}

function createWarmupSets(definitions) {
  return definitions.map((set, index) => ({ ...structuredClone(set), number: index + 1, weight: "", reps: "", status: "pending", completed: false, completedAt: null, skippedByExercise: false }));
}

function createSession(day) {
  return {
    id: uid(), dayId: day.id, dayName: day.letter ? `${day.letter} — ${day.name}` : day.name,
    group: day.group, startedAt: new Date().toISOString(), finishedAt: null, currentExercise: 0,
    exercises: day.exercises.map((ex, index) => {
      const variant = ex.warmupVariants?.[0];
      const workingSets = prescribedSets(ex);
      return { id: ex.id, name: ex.name, restSeconds: ex.restSeconds, transitionRestSeconds: ex.transitionRestSeconds, note: ex.note, info: ex.info || "", status: index === 0 ? "active" : "pending",
        ...(day.letter ? { variant: ex.variants?.length === 1 ? ex.variants[0] : "", group: ex.group || day.group } : {}),
        warmupVariantId: variant?.id || null, warmupVariantLabel: variant?.label || "", warmupSets: createWarmupSets(variant?.sets || ex.warmupSets),
        workingSets: workingSets.map((set, i) => ({ ...set, number: i + 1, weight: "", reps: "", ...(ex.perLeg ? { repsRight: "" } : {}), actualRir: "", completed: false, completedAt: null })) };
    }),
    timer: { status: "idle", kind: null, durationMs: 0, remainingMs: 0, endTimestamp: null, exerciseIndex: null, exerciseName: "", warmupIndex: null, nextSetLabel: "", nextExerciseIndex: null, nextExerciseName: "" }
  };
}

function prescribedSets(ex) {
  return ex.thirdSet && state.settings.thirdSquatSet ? [...ex.workingSets, ex.workingSets[1]] : ex.workingSets;
}
function variantKey(value) { return String(value || "").trim().replace(/\s+/g, " ").toLowerCase(); }
// Solo limita las opciones de hoy. Nunca reclasifica ni elimina registros anteriores.
function offeredEquipment(id,label) {
  if (id!=="3p1-plano") return true;
  const key=variantKey(label);
  return /^(?:máquina|maquina|mancuernas?)(?: |$)/.test(key) && !/\b(?:barra|multipower|smith)\b/.test(key);
}
function latestExercise(exercise, samePrescription = false) {
  if (!Insights.identified(exercise.variant)) return null;
  for (const session of referenceHistory(exercise.id).slice().sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt))) {
    const ex = session.exercises.find(item => item.id === exercise.id &&
      (!samePrescription || (item.workingSets.length === exercise.workingSets.length &&
        item.workingSets.every((set, i) => set.maxReps === exercise.workingSets[i].maxReps))) &&
      item.workingSets.filter(set => set.completed).every(set =>
        variantKey(set.variant ?? item.variant ?? item.warmupVariantId) === variantKey(exercise.variant ?? exercise.warmupVariantId)) &&
      exerciseStatus(item) !== "skipped" && item.workingSets.some(set => set.completed));
    if (ex) return ex;
  }
  return null;
}
function sessionBelowUsual(session,now) {
  if (!session) return false;
  return session.exercises.some(other=>{
    if (Insights.done(other).length<2) return false;
    const records=Insights.exposures(referenceHistory(other.id),other.id,other.variant,true);
    const samples=Insights.comparableDays(other,records,Insights.dateKey(now));
    return Insights.performance(other,samples,now)?.low;
  });
}
function progression(ex,now=Date.now(),inSession=state.activeSession?.exercises.includes(ex)) {
  const today=Insights.dateKey(now), wellness=todayWellness(today);
  const {overlap}=recoveryPlan({exercises:[ex]},now);
  const recent=overlap && now-overlap.at<48*HOUR ? overlap : null;
  const history=referenceHistory(ex.id).filter(s=>Date.parse(s.finishedAt)<=now);
  const model=Insights.coach(ex,history,state.settings,wellness,today,recent);
  const plan=inSession ? Insights.liveCoach(ex,model,state.settings,wellness,now,sessionBelowUsual(state.activeSession,now)) : model.plan;
  const adapted=Mentor.adapt(ex,plan,history,today,inSession?state.activeSession:null);
  const baseline=Adaptive.adapt(ex,adapted,model.samples,inSession,now);
  const cautious=Personal.moderate(ex,baseline,model.samples);
  return Equipment.available(ex,inSession?Companion.adapt(ex,cautious,model.samples,now):cautious);
}

function expectedWorkingWeight(exercise) {
  const current = Number(exercise.workingSets?.[0]?.weight);
  if (Number.isFinite(current) && current > 0 && !Mentor.limited(exercise.workingSets[0]) && variantKey(exercise.workingSets[0].variant ?? exercise.variant) === variantKey(exercise.variant)) return current;
  const previous = latestExercise(exercise)?.workingSets.find(set => set.completed && !Mentor.limited(set) && Number(set.weight) > 0);
  if (previous?.autoSource || previous?.linked) return progression(exercise).targets?.[0]?.weight??null;
  return previous ? Number(previous.weight) : null;
}
function suggestedWarmupWeight(exercise, set) {
  if (Insights.jointWarning(todayWellness()) || Mentor.discomfort(exercise)) return null;
  const reference = expectedWorkingWeight(exercise);
  if (!reference || !Number.isFinite(set.targetLoadPercent)) return null;
  const weight=Math.round(reference * set.targetLoadPercent / 50) / 2;
  const list=Equipment.profile(exercise)?.weights;
  return list?.length && !list.includes(weight)?null:weight;
}

function setHeader(title, kicker, back = false) {
  const heading = document.querySelector("#page-title");
  heading.textContent = title;
  heading.classList.toggle("long-title", String(title).length > 10);
  document.querySelector("#header-kicker").textContent = kicker;
  document.querySelector("#back-button").classList.toggle("hidden", !back);
  document.querySelectorAll(".bottom-nav button").forEach(b => b.classList.toggle("active", b.dataset.route === route));
}

function render() {
  if(route!=="session") Companion.stop();
  if (storage.readError) return renderRecovery();
  if (route === "home") renderHome();
  else if (route === "day") renderDay();
  else if (route === "session") renderSession();
  else if (route === "history") renderHistory();
  else if (route === "settings") renderSettings();
  else if (route === "calendar") renderCalendar();
  else if (route === "evolution") renderEvolution();
  if (route !== "session") renderTimer();
  window.scrollTo({ top: 0, behavior: "instant" });
  syncWakeLock();
}

function cycleState(history=state.history) {
  const days = workoutProgram.days;
  const last = history.find(s => dayById(s.dayId) && s.finishedAt);
  const after = days.findIndex(day => day.id === last?.dayId) + 1;
  const optionalSkipped = last && state.settings.optionalSkippedAfter === last.id;
  const index = after === days.length || (after === 3 && optionalSkipped) ? 0 : after;
  return { next: days[index], last };
}

// Metadatos de planificación. No cambian las plantillas ni se guardan en el historial.
// Los identificadores sin prefijo incluyen también ejercicios de las exportaciones antiguas.
const recoveryGroups = {
  pectorales: "inclinado plano press-inclinado press-plano-mancuernas press-plano-barra aperturas-polea fondos-paralelas",
  hombros: "inclinado plano press-hombro laterales reverse press-inclinado press-plano-mancuernas press-plano-barra elevaciones-laterales-polea elevaciones-laterales pajaros fondos-paralelas",
  tríceps: "inclinado plano press-hombro triceps-cabeza extension-triceps press-inclinado press-plano-mancuernas press-plano-barra extension-triceps-cabeza extension-triceps-polea jalon-triceps fondos-paralelas",
  espalda: "jalon jalon-alternativo remo-apoyado remo-maquina reverse dominadas-jalon remo-pecho jalon-unilateral remo-unilateral jalon-neutro pajaros",
  bíceps: "jalon jalon-alternativo remo-apoyado remo-maquina predicador curl-biceps dominadas-jalon remo-pecho jalon-unilateral remo-unilateral jalon-neutro curl-predicador curl-inclinado curl-cable",
  cuádriceps: "sentadilla prensa extension-cuadriceps bulgara hack-squat sentadilla-bulgara prensa-pies-altos",
  glúteos: "sentadilla prensa peso-muerto bulgara hack-squat peso-muerto-rumano sentadilla-bulgara prensa-pies-altos",
  isquios: "curl-tumbado peso-muerto peso-muerto-rumano curl-femoral-a",
  gemelos: "gemelos gemelo-a gemelo-b",
  abdominales: "abdominales abdominal",
  aductores: "aductor sentadilla prensa bulgara hack-squat sentadilla-bulgara prensa-pies-altos"
};
const musclesByExercise = new Map();
for (const [muscle, ids] of Object.entries(recoveryGroups)) {
  for (const id of ids.split(" ")) {
    if (!musclesByExercise.has(id)) musclesByExercise.set(id, []);
    musclesByExercise.get(id).push(muscle);
  }
}
function musclesFor(id, variant) {
  if (id === "3p1-gemelos-abdominales") {
    const choice = String(variant || "").trim().toLowerCase();
    return ["gemelos", "abdominales"].includes(choice) ? [choice] : ["gemelos", "abdominales"];
  }
  return musclesByExercise.get(id.replace(/^3p1-/, "")) || [];
}

const HOUR = 3600000;
function recoveryPlan(day, now = Date.now()) {
  const target = new Set(day.exercises.flatMap(ex => musclesFor(ex.id,ex.variant)));
  let first = Infinity;
  let overlap = null;
  for (const session of state.history) {
    const end = Date.parse(session.finishedAt);
    if (!Number.isFinite(end) || end > now) continue;
    if (dayById(session.dayId)) {
      const start = Date.parse(session.startedAt);
      first = Math.min(first, start <= end ? start : end);
    }
    if (end <= now - 72 * HOUR) continue;
    for (const ex of session.exercises) {
      if (exerciseStatus(ex) === "skipped") continue;
      for (const set of ex.workingSets) {
        if (!set.completed) continue;
        const logged = Date.parse(set.completedAt);
        const at = Number.isFinite(logged) && logged <= end ? logged : end;
        if (at <= now - 72 * HOUR || (overlap && at <= overlap.at)) continue;
        const muscles = musclesFor(ex.id, set.variant ?? ex.variant).filter(m => target.has(m));
        if (muscles.length) overlap = { at, muscles, name: ex.name, session: session.dayName };
      }
    }
  }
  return { intro: now < first + 28 * 24 * HOUR, overlap };
}

function planningText(day, now = Date.now()) {
  const { intro, overlap } = recoveryPlan(day, now);
  let message = "El orden no fija una fecha. Elige el día según tu recuperación.";
  if (overlap) {
    const from = overlap.at + 48 * HOUR, to = overlap.at + 72 * HOUR;
    const label = now < from ? "Poco tiempo de recuperación." : "En la ventana orientativa de recuperación.";
    const example = day.exercises.find(ex => musclesFor(ex.id).some(m => overlap.muscles.includes(m)));
    const shared = musclesFor(example.id).filter(m => overlap.muscles.includes(m));
    message = `<strong>${label}</strong> ${escapeHtml(overlap.session)}: ${escapeHtml(overlap.name)}. En ${day.letter}, ${example.name} puede volver a trabajar ${shared.join(", ")}. Referencia de 48–72 h: del ${formatDate(from)} al ${formatDate(to)}. Ajusta la fecha a cómo te encuentres; no es una cita ni un bloqueo.`;
  }
  return `<p class="pre-session-note${overlap ? " recovery-note" : ""}"><strong>Cuándo entrenar</strong><br>${message}</p>${intro ? '<p class="muted small">Primeras 4 semanas: prioriza solo A, B y C. D es opcional; hazlo únicamente si te has recuperado lo suficiente.</p>' : ""}`;
}
function planningPanel(day) {
  return `<div data-plan-for="${day.id}">${planningText(day)}</div>`;
}
function refreshPlanning() {
  const panel = document.querySelector("[data-plan-for]");
  const day = panel && dayById(panel.dataset.planFor);
  if (day && document.visibilityState === "visible") {
    const html = planningText(day);
    if (panel.innerHTML !== html) panel.innerHTML = html;
  }
}

function skipOptional() {
  const cycle = cycleState();
  if (state.activeSession || !cycle.next.optional) return;
  const updated = { ...state, settings: { ...state.settings, optionalSkippedAfter: cycle.last.id } };
  if (!storage.save(updated)) return render();
  state = updated;
  selectedDayId = workoutProgram.days[0].id;
  route = "day";
  render();
}

function renderHome() {
  setHeader("ENTRENO", "TU RUTINA");
  const { next, last } = cycleState();
  const active = state.activeSession;
  const nextAction = active
    ? '<button class="button full" data-action="resume-session">REANUDAR SESIÓN</button>'
    : `${next.optional ? '<button class="button full" data-action="skip-optional">OMITIR D Y PASAR A A</button>' : ""}<button class="button ${next.optional ? "secondary " : ""}full" data-action="open-day" data-day="${next.id}">VER ENTRENAMIENTO ${next.letter}</button>`;
  main.innerHTML = `<section class="panel cycle"><p class="eyebrow">CICLO FLEXIBLE 3+1</p>
    <h2>${active ? (active.pausedAt ? "En pausa · " : "En curso · ") + escapeHtml(active.dayName) : "Siguiente en la secuencia · " + next.letter + " — " + next.name + (next.optional ? " (opcional)" : "")}</h2>
    <p class="muted">${last?"Última sesión: "+escapeHtml(last.dayName)+". ":""}A → B → C · D opcional</p>
    ${active ? "" : planningPanel(next)}${nextAction}</section>
    ${active?"":Follow.briefing(next).html+Interview.closing(last,true)}
    ${Trainer.panel()}${Direction.panel()}
    ${Personal.reminder()}
    <details class="panel guidance" data-block><summary>Mi bloque de entrenamiento</summary><div data-stage></div></details>
    ${active?"":Forecast.planning(next)}
    ${active?"":Debrief.panel(last,"home")}
    ${Readiness.panel(active?activeDay():next)}${Review.panel()}${wellnessForm()}
    <h2>${active?"Consultar entrenamientos":"Elige qué entrenar hoy"}</h2>
    <p class="small muted">${active?"Reanuda o cierra la sesión actual antes de empezar otra.":"Puedes cambiar el orden. Solo se guardará el entrenamiento que finalices."}</p>
    <section class="day-grid" aria-label="Plantillas de entrenamiento">${workoutProgram.days.map(day => `
      <button class="day-card" data-action="open-day" data-day="${day.id}" type="button">
        <span class="day-card-top"><span class="day-number">ENTRENAMIENTO ${day.letter}</span><span class="badge">${day.optional ? "OPCIONAL" : "PRINCIPAL"}</span></span>
        <strong>${day.name}</strong><span class="muted small">${day.subtitle}</span></button>`).join("")}</section>
    ${Journal.recoveryCard(referenceHistory(),Insights.dateKey())}${Journal.panel()}${homeInsights(next)}${backupStatus()}`;
}

function renderDay() {
  const day = dayById(selectedDayId);
  if (!day) { route = "home"; return render(); }
  setHeader(day.name, `ENTRENAMIENTO ${day.letter}`, true);
  const active = state.activeSession;
  const { next } = cycleState();
  const following=workoutProgram.days[(workoutProgram.days.indexOf(day)+1)%workoutProgram.days.length];
  const workingCount = day.exercises.reduce((n, ex) => n + prescribedSets(ex).length, 0);
  const briefing=active?null:Follow.briefing(day);
  main.innerHTML = `<section class="panel"><p class="eyebrow">${day.optional ? "OPCIONAL" : "PRINCIPAL"}</p><h2>${day.letter} — ${day.name}</h2>
    <p>${day.subtitle}</p><p class="muted">${day.exercises.length} ejercicios · ${workingCount} series efectivas</p>
    ${!active ? planningPanel(day) : ""}
    ${active?"":briefing.html+Interview.preview(briefing.question)}
    ${day.exercises.some(ex => ex.thirdSet) ? '<label class="toggle">Tercera serie de sentadilla en nuevas sesiones B<input type="checkbox" data-setting="thirdSquatSet" ' + (state.settings.thirdSquatSet ? "checked" : "") + '></label>' : ""}
    ${active ? `<button class="button full" data-action="resume-session">REANUDAR · ${escapeHtml(active.dayName)}</button>` :
      `${day!==next?`<p class="day-goal">Has elegido ${day.letter} en lugar de ${next.letter}. Al finalizar seguirá ${following.optional?"D (opcional) o A":following.letter}. No se registran días saltados.</p>`:""}
      <button class="button full" data-action="start-session">COMENZAR ENTRENAMIENTO</button>`}
    </section>${active?"":Direction.timePanel(day)}<section class="exercise-list">${day.exercises.map((ex,i) => {
      const set = ex.workingSets[0];
      return `<article class="panel"><span class="day-number">${String(i+1).padStart(2,"0")}</span><h3>${ex.name}</h3>
        <p class="muted small">${prescribedSets(ex).length} × ${set.minReps}–${set.maxReps}${ex.perLeg ? " por pierna" : ""} · RIR ${set.targetRir}<br>
        Aproximaciones: ${programWarmups(ex).length}<br>Descanso: ${ex.restSeconds}${ex.restMax ? "–" + ex.restMax : ""} s${ex.id==="3p1-plano"?"<br>Variantes: máquina o mancuernas":""}</p>${dayPreview(ex,day)}</article>`;
    }).join("")}</section>`;
}

function renderSession() {
  if (storage.readError) return renderRecovery();
  const s = state.activeSession;
  if (!s || s.pausedAt) { route = "home"; return render(); }
  const day = activeDay();
  setHeader(day.name, "SESIÓN ACTIVA", false);
  const done = completedSetCount(s), total = totalSetCount(s);
  const completedExercises=s.exercises.filter(exercise=>exerciseStatus(exercise)==="completed").length;
  const skippedExercises=s.exercises.filter(exercise=>exerciseStatus(exercise)==="skipped").length;
  const pending=entryTarget(s);
  main.innerHTML = `<section class="session-summary"><div class="stat"><strong>${done}/${total}</strong><span>EFECTIVAS</span></div><div class="stat"><strong>${completedExercises}/${s.exercises.length}</strong><span>EJERCICIOS${skippedExercises ? ` · ${skippedExercises} omit.` : ""}</span></div><div class="stat"><strong>${sessionDuration(s)}</strong><span>TIEMPO</span></div></section>
    ${pending?'<button class="button full session-jump" data-action="jump-set">IR A LA SERIE PENDIENTE</button>':""}
    ${Trainer.panel()}${Debrief.panel(s,"live")}
    ${state.settings.localVoice?'<button class="button secondary full" data-action="voice-next">Escuchar siguiente serie</button>':""}
    <button class="button secondary full guided-switch" data-action="guided" aria-pressed="${!!s.guided}">${s.guided?"Ver todas las series":"Guía de serie · vista rápida"}</button>
    <section class="exercise-list${s.guided?" guided":""}">${s.exercises.map((ex, exIndex) => renderExercise(ex, exIndex, day)).join("")}</section>
    ${sessionTools(s)}${wellnessForm()}
    <section class="panel session-finish"><h2>Cierre de sesión</h2>
      ${Interview.closing(s)}
      <p class="muted">Finalizar guarda las series registradas${dayById(s.dayId) ? " y avanza el ciclo" : ""}. Pausar conserva el ejercicio y el descanso para continuar más tarde.</p>
      <button class="button full" data-action="finish-session">FINALIZAR ENTRENAMIENTO</button>
      <button class="button secondary full" data-action="pause-session">PAUSAR ENTRENAMIENTO</button>
      <button class="button danger-outline full" data-action="cancel-session">CANCELAR ENTRENAMIENTO</button></section>`;
  renderTimer();
}

// Una referencia visible no autoriza a comparar cargas ni a sugerir un peso.
function renderLastWeights(ex) {
  const exact = Insights.identified(ex.variant);
  const selected = variantKey(ex.variant);
  for (const session of referenceHistory(ex.id).slice().sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt))) {
    const prior = session.exercises.find(item => item.id === ex.id);
    if (!prior || exerciseStatus(prior) === "skipped") continue;
    const matches = set => exact ? variantKey(set.variant ?? prior.variant) === selected :
      ex.id!=="3p1-plano" || !Insights.identified(set.variant??prior.variant) || offeredEquipment(ex.id,set.variant??prior.variant);
    const sets = Insights.done(prior).filter(set => matches(set) && set.weight != null &&
      String(set.weight).trim() !== "" && Number.isFinite(Number(set.weight)) && Number(set.weight) >= 0);
    if (!sets.length) continue;
    const lines = sets.map(set => {
      const equipment = String(set.variant ?? prior.variant ?? "").trim() || "Sin identificar";
      const rir = set.actualRir != null && set.actualRir !== "" ? " · RIR " + set.actualRir : "";
      const number = set.number ?? prior.workingSets.indexOf(set) + 1;
      return `<div>S${escapeHtml(number)} · <b>${escapeHtml(set.weight)} kg × ${escapeHtml(repText(set))}</b>${escapeHtml(rir)} · ${escapeHtml(equipment)}${Mentor.limited(set)?" · incidencia, solo registro":""}${set.autoSource?" · recuperada automáticamente":set.inferredEquipment?" · equipo inferido, verifica":set.linked?" · vinculada":""}</div>`;
    });
    const warmups = (prior.warmupSets || []).filter(set => set.status === "completed" && matches(set));
    const warmupText = warmups.map(set => `${set.weight ?? "—"} kg × ${set.reps || "—"} · ${set.variant ?? prior.variant ?? ""}`).join(" · ");
    return `<div class="last-session"><strong>Última vez · efectivas</strong> · ${Insights.sessionDate(session)}
      ${lines.join("")}
      ${exact ? "" : "<p>Solo como referencia. Confirma el equipo de hoy para comparar cargas.</p>"}
      ${warmups.length ? `<details class="last-warmups"><summary>Aproximaciones utilizadas</summary><span>${escapeHtml(warmupText)}</span></details>` : ""}</div>`;
  }
  return `<div class="last-session">${exact ? "Sin pesos registrados para esta variante." : "Sin pesos comparables para este ejercicio."}</div>`;
}

function renderExercise(ex, exIndex, day) {
  const status=exerciseStatus(ex),done=status==="completed",skipped=status==="skipped",current=exIndex===state.activeSession.currentExercise&&!done&&!skipped;
  const programEx = day.exercises.find(e=>e.id===ex.id);
  const recommendation = done || skipped ? "" : suggestionCard(ex,exIndex);
  const label=skipped?"OMITIDO":done?"COMPLETADO":current||status==="active"?"EN CURSO":"PENDIENTE";
  const minReps = Math.min(...ex.workingSets.map(set => set.minReps));
  const maxReps = Math.max(...ex.workingSets.map(set => set.maxReps));
  return `<details class="exercise-card ${done ? "done" : ""} ${skipped ? "skipped" : ""} ${current ? "current" : ""}" data-exercise="${exIndex}" ${current || skipped ? "open" : ""}>
    <summary class="exercise-summary"><div><span class="badge ${done ? "accent" : skipped ? "warning" : ""}">${label}</span><h3>${escapeHtml(ex.name)}</h3><div class="exercise-meta"><span>${ex.warmupSets.length} aprox. · ${ex.workingSets.length} efectivas</span><span>${minReps}-${maxReps} reps${ex.note ? " por pierna" : ""}</span><span>RIR ${escapeHtml(ex.workingSets.map(set=>set.targetRir).join(" / "))}</span><span>Entre series: ${formatTime(ex.restSeconds)}</span><span>Al siguiente: ${formatTime(ex.transitionRestSeconds)}</span></div></div></summary>
    ${skipped ? `<div class="exercise-actions"><p class="muted small">Este ejercicio y sus aproximaciones pendientes no contarán como realizados.</p><button class="button secondary full" data-action="recover-exercise" data-exercise="${exIndex}">RECUPERAR EJERCICIO</button></div>` : `${current && state.activeSession.guided?'<div class="series-guide">':""}${recommendation}${renderExerciseOptions(ex, exIndex, programEx)}${renderLastWeights(ex)}${uncertainPanel(ex.id)}${ex.info ? `<button type="button" class="exercise-info" data-action="exercise-info" data-exercise="${exIndex}">ⓘ Indicaciones de aproximación</button>` : ""}${renderWarmupBlock(ex, exIndex, programEx, current)}<div class="sets working-block"><div class="block-title"><span>SERIES EFECTIVAS</span><small>${ex.workingSets.length}</small></div>${ex.workingSets.map((set,setIndex)=>renderSet(set,exIndex,setIndex)).join("")}${!done ? `<button class="button ghost full" data-action="skip-exercise" data-exercise="${exIndex}">SALTAR EJERCICIO</button>` : ""}</div>${current && state.activeSession.guided?"</div>":""}`}</details>`;
}

function variantTag(record) {
  return record.variant ? " · " + escapeHtml(record.variant) : "";
}
function repText(set) {
  return "repsRight" in set ? `${set.reps || "—"} izq. / ${set.repsRight || "—"} der.` : set.reps || "—";
}
function workingRepInputs(set, exIndex, setIndex, editing) {
  const fields = "repsRight" in set ? [["reps", "Reps izquierda"], ["repsRight", "Reps derecha"]] : [["reps", "Repeticiones"]];
  return fields.map(([field,label]) => `<label>${label}<input ${editing ? "data-history-field" : "data-field"}="${field}" data-series="working"
    data-exercise="${exIndex}" data-set="${setIndex}" type="number" inputmode="numeric" min="0" step="1" value="${escapeHtml(set[field])}"></label>`).join("");
}
function renderExerciseOptions(ex, index, template) {
  if (!("variant" in ex)) return "";
  const used = new Set(template?.variants || []);
  for (const [k,p] of Object.entries(state.settings.gear||{})) {
    if (k.startsWith(ex.id+"|") && offeredEquipment(ex.id,p.label)) used.add(p.label);
  }
  for (const session of referenceHistory(ex.id)) {
    const prior = session.exercises.find(item => item.id === ex.id);
    for (const set of prior?.workingSets || []) if (set.variant && offeredEquipment(ex.id,set.variant)) used.add(set.variant);
  }
  const seconds = (field, label, value) => `<label>${label}<input data-option="${field}" type="number" inputmode="numeric" min="1" step="1" value="${Number(value)}"></label>`;
  return `${quickEquipment(ex,index,template)}<details class="exercise-options"><summary>Variante y descansos · ${escapeHtml(ex.variant || "sin identificar")}</summary>
    <label>Variante o máquina<input type="text" maxlength="80" data-option="variant" list="variants-${index}" placeholder="${ex.id==="3p1-plano"?"Máquina 2 o Mancuernas":"Ej. máquina 2"}" value="${escapeHtml(ex.variant)}"></label>
    <datalist id="variants-${index}">${[...used].map(v => `<option value="${escapeHtml(v)}"></option>`).join("")}</datalist>
    <p class="muted small">El equipo habitual se propone automáticamente. Los cambios se aplican a las series aún vacías de esta sesión.</p>
    <div class="set-inputs">${seconds("restSeconds", "Entre series (s)", ex.restSeconds)}${seconds("transitionRestSeconds", "Al siguiente (s)", ex.transitionRestSeconds)}</div>
    ${ex.warmupSets.length ? `<div class="set-inputs">${ex.warmupSets.map((s,i) => seconds("warmup-" + i, "Descanso A" + (i + 1) + " (s)", s.restSeconds)).join("")}</div>` : ""}
    <button class="button secondary full" data-action="save-exercise-options" data-exercise="${index}">APLICAR A ESTA SESIÓN</button></details>${Equipment.panel(ex,index)}`;
}
function selectEquipment(ex,label) {
  // En sesiones antiguas, el equipo puede figurar solo en el ejercicio.
  for (const set of [...ex.warmupSets,...ex.workingSets]) {
    if (!untouched(set)) set.variant ??= ex.variant ?? "";
  }
  ex.variant=label;
}
function saveExerciseOptions(button) {
  const ex = state.activeSession?.exercises[Number(button.dataset.exercise)];
  if (!ex || !("variant" in ex)) return;
  const container = button.closest(".exercise-options");
  const rests = [...container.querySelectorAll('input[type="number"]')];
  if (!rests.every(el => Number.isSafeInteger(Number(el.value)) && Number(el.value) > 0)) {
    notify("Introduce descansos en segundos enteros mayores que cero");
    return;
  }
  const label=container.querySelector('[data-option="variant"]').value.trim().slice(0,80);
  if (label && label!==ex.variant && !offeredEquipment(ex.id,label)) {
    notify("Press plano: elige Mancuernas o indica la máquina concreta (p. ej. Máquina 2).");
    return;
  }
  selectEquipment(ex,label);
  for (const input of rests) {
    const key = input.dataset.option;
    if (key.startsWith("warmup-")) ex.warmupSets[Number(key.slice(7))].restSeconds = Number(input.value);
    else ex[key] = Number(input.value);
  }
  if (persist()) {
    renderSession();
    if (ex.id==="3p1-plano") {
      const card=main.querySelector('.exercise-card[data-exercise="'+Number(button.dataset.exercise)+'"]');
      if (card) card.open=true;
    }
    notify("Opciones de la sesión guardadas");
  }
}

function renderWarmupBlock(exercise, exIndex, programExercise, current) {
  const variants = programExercise?.warmupVariants || [];
  if (!exercise.warmupSets.length && !variants.length) return `<div class="warmup-empty"><span>APROXIMACIÓN</span><small>No necesaria</small></div>`;
  const hasPending = exercise.warmupSets.some(set => set.status === "pending");
  const variantButtons = variants.length ? `<div class="variant-picker" role="group" aria-label="Variante de aproximación">${variants.map(variant => `<button type="button" data-action="select-warmup-variant" data-exercise="${exIndex}" data-variant="${variant.id}" class="${exercise.warmupVariantId === variant.id ? "selected" : ""}">${escapeHtml(variant.label)}</button>`).join("")}</div>` : "";
  return `<details class="warmup-block" ${current && hasPending ? "open" : ""}><summary><span>APROXIMACIÓN <small>(${exercise.warmupSets.length})</small></span><span class="muted small">mostrar / ocultar</span></summary>${variantButtons}<p class="warmup-guidance">Debe sentirse fácil · lejos del fallo · RIR 5+ orientativo</p><div class="warmup-sets">${exercise.warmupSets.map((set, setIndex) => renderWarmupSet(exercise, set, exIndex, setIndex)).join("")}</div></details>`;
}

function renderWarmupSet(exercise, set, exIndex, setIndex) {
  const skipped = set.status === "skipped", completed = set.status === "completed";
  const suggestion = variantKey(set.variant ?? exercise.variant) === variantKey(exercise.variant) ? suggestedWarmupWeight(exercise, set) : null;
  const rest = set.minRestSeconds ? `${formatTime(set.minRestSeconds)}–${formatTime(set.restSeconds)}` : formatTime(set.restSeconds);
  return `<article class="warmup-set ${completed ? "done" : ""} ${skipped ? "skipped" : ""}"><div class="set-top"><span class="set-title">A${escapeHtml(set.number)}${variantTag(set)}${set.optional ? " · OPCIONAL" : ""}${completed ? " · ✓" : skipped ? " · OMITIDA" : ""}</span><span class="warmup-target">${escapeHtml(set.loadLabel)} · ${escapeHtml(set.targetReps)} reps · ${rest}</span></div>${skipped ? `<button type="button" class="button secondary full" data-action="recover-warmup" data-exercise="${exIndex}" data-set="${setIndex}">RECUPERAR APROXIMACIÓN</button>` : `<div class="set-inputs"><label class="input-suffix">Peso<input data-field="weight" data-series="warmup" data-exercise="${exIndex}" data-set="${setIndex}" type="number" inputmode="decimal" min="0" step="any" value="${escapeHtml(set.weight)}"><span>kg</span></label><label>Repeticiones<input data-field="reps" data-series="warmup" data-exercise="${exIndex}" data-set="${setIndex}" type="number" inputmode="numeric" min="0" step="1" value="${escapeHtml(set.reps)}"></label></div>${suggestion !== null ? `<p class="load-suggestion">Carga orientativa: ${suggestion} kg (sobre ${expectedWorkingWeight(exercise)} kg efectivos)</p>` : ""}<div class="warmup-actions"><button type="button" class="button ${completed ? "secondary" : ""}" data-action="toggle-warmup" data-exercise="${exIndex}" data-set="${setIndex}">${completed ? "DESMARCAR" : "✓ COMPLETAR"}</button>${!completed ? `<button type="button" class="button ghost" data-action="skip-warmup" data-exercise="${exIndex}" data-set="${setIndex}">SALTAR</button>` : ""}</div>`}</article>`;
}

function renderSet(set, exIndex, setIndex) {
  return `<article class="set-card ${set.completed ? "done" : ""}"><div class="set-top"><span class="set-title">S${escapeHtml(set.number)}${set.completed ? " · ✓" : ""} · ${escapeHtml(set.minReps)}-${escapeHtml(set.maxReps)} REPS${variantTag(set)}</span><span class="target-rir">RIR OBJ. ${escapeHtml(set.targetRir)}</span></div>
    <div class="set-inputs"><label class="input-suffix">Peso<input data-field="weight" data-series="working" data-exercise="${exIndex}" data-set="${setIndex}" type="number" inputmode="decimal" min="0" step="any" value="${escapeHtml(set.weight)}"><span>kg</span></label>
    ${workingRepInputs(set, exIndex, setIndex, false)}</div>
    ${shortcutButtons(state.activeSession.exercises[exIndex],exIndex,setIndex)}
    <label>RIR realizado <span class="muted">(opcional)</span></label><div class="rir-picker" role="group" aria-label="RIR realizado">${["0","1","2","3","4+"].map(v=>`<button type="button" data-action="set-rir" data-exercise="${exIndex}" data-set="${setIndex}" data-value="${v}" class="${set.actualRir===v ? "selected" : ""}">${v}</button>`).join("")}</div>
    ${Mentor.controls(set,exIndex,setIndex)}
    <button type="button" class="button full ${set.completed ? "secondary" : ""}" data-action="toggle-set" data-exercise="${exIndex}" data-set="${setIndex}">${set.completed ? "DESMARCAR SERIE" : "✓ COMPLETAR SERIE"}</button></article>`;
}

function renderHistory() {
  if (storage.readError) return renderRecovery();
  setHeader("HISTORIAL", "TUS SESIONES");
  main.innerHTML = archivePanel()+(state.history.length ? state.history.map(renderHistorySession).join("") : `<div class="empty"><h2>Aún no hay sesiones</h2><p>Finaliza tu primer entrenamiento y aparecerá aquí.</p></div>`);
}

function renderHistorySession(session) {
  const editing=editingHistoryId===session.id&&historyDraft;
  const shown=editing?historyDraft:session;
  return `<details class="panel history-item" data-session="${escapeHtml(session.id)}" ${editing?"open":""}><summary><div class="row"><div><h3>${escapeHtml(shown.dayName)}</h3><span class="muted small">${formatDate(shown.finishedAt || shown.startedAt)}</span></div><span class="badge">${dayById(shown.dayId) || shown.result ? ((shown.result || sessionResult(shown)) === "complete" ? "COMPLETA · " : "PARCIAL · ") : ""}${sessionDuration(shown)}</span></div></summary>
    ${editing?"":Interview.record(session)+Debrief.panel(session,"history")}
    ${shown.exercises.map((exercise,exerciseIndex)=>renderHistoryExercise(exercise,exerciseIndex,Boolean(editing))).join("")}
    <div class="history-actions">${editing?`<button class="button secondary" data-action="cancel-history-edit">CANCELAR EDICIÓN</button><button class="button" data-action="save-history-edit" data-session="${escapeHtml(session.id)}">GUARDAR CAMBIOS</button>`:`<button class="button secondary" data-action="edit-history" data-session="${escapeHtml(session.id)}">EDITAR</button><button class="button danger-outline" data-action="delete-history" data-session="${escapeHtml(session.id)}">ELIMINAR SESIÓN</button>`}</div></details>`;
}

function renderHistoryExercise(exercise, exerciseIndex, editing) {
  const skipped=exerciseStatus(exercise)==="skipped";
  return `<div class="history-exercise"><div class="row"><strong>${escapeHtml(exercise.name)}${variantTag(exercise)}</strong>${skipped?`<span class="badge warning">OMITIDO</span>`:""}</div>${skipped&&!editing?`<div class="history-set">No realizado</div>`:`${exercise.warmupSets?.length ? `<p class="history-block-title">APROXIMACIONES</p>${exercise.warmupSets.map((set,setIndex)=>renderHistoryWarmup(set,exerciseIndex,setIndex,editing)).join("")}` : ""}<p class="history-block-title">SERIES EFECTIVAS</p>${exercise.workingSets.map((set,setIndex)=>renderHistorySet(set,exerciseIndex,setIndex,editing)).join("")}`}</div>`;
}

function renderHistoryWarmup(set, exerciseIndex, setIndex, editing) {
  if (set.status === "skipped" && !editing) return `<div class="history-set warmup-history">A${escapeHtml(set.number)} · omitida</div>`;
  if (!editing) return `<div class="history-set warmup-history">A${escapeHtml(set.number)} · ${set.status === "completed" ? `${escapeHtml(set.weight || "—")} kg × ${escapeHtml(set.reps || "—")}${variantTag(set)}` : "no completada"}</div>`;
  return `<article class="history-edit-set warmup-history"><div class="set-top"><span class="set-title">A${escapeHtml(set.number)}</span><span class="warmup-target">${escapeHtml(set.loadLabel || "Aproximación")}</span></div><div class="set-inputs"><label class="input-suffix">Peso<input data-history-field="weight" data-series="warmup" data-exercise="${exerciseIndex}" data-set="${setIndex}" type="number" inputmode="decimal" min="0" step="any" value="${escapeHtml(set.weight)}"><span>kg</span></label><label>Repeticiones<input data-history-field="reps" data-series="warmup" data-exercise="${exerciseIndex}" data-set="${setIndex}" type="number" inputmode="numeric" min="0" step="1" value="${escapeHtml(set.reps)}"></label></div></article>`;
}

function renderHistorySet(set, exerciseIndex, setIndex, editing) {
  if (!editing) {
    const recorded = set.completed || set.weight !== "" || set.reps !== "" || set.repsRight || set.actualRir;
    const values = recorded ? `${escapeHtml(set.weight || "—")} kg × ${escapeHtml(repText(set))}${variantTag(set)} · RIR obj. ${escapeHtml(set.targetRir)}${set.actualRir != null && set.actualRir !== "" ? " · real " + escapeHtml(set.actualRir) : ""}` : "";
    return `<div class="history-set">${set.completed ? "" : "Serie no completada" + (values ? " · " : "")}${values}</div>`;
  }
  return `<article class="history-edit-set"><div class="set-top"><span class="set-title">S${escapeHtml(set.number)}${variantTag(set)}</span><span class="target-rir">RIR OBJ. ${escapeHtml(set.targetRir)}</span></div><div class="set-inputs"><label class="input-suffix">Peso<input data-history-field="weight" data-series="working" data-exercise="${exerciseIndex}" data-set="${setIndex}" type="number" inputmode="decimal" min="0" step="any" value="${escapeHtml(set.weight)}"><span>kg</span></label>${workingRepInputs(set, exerciseIndex, setIndex, true)}</div><label>RIR realizado <span class="muted">(opcional)</span></label><div class="rir-picker" role="group" aria-label="RIR realizado de la serie ${escapeHtml(set.number)}">${["0","1","2","3","4+"].map(value=>`<button type="button" data-action="history-rir" data-exercise="${exerciseIndex}" data-set="${setIndex}" data-value="${value}" class="${set.actualRir===value?"selected":""}">${value}</button>`).join("")}</div>${Mentor.controls(set,exerciseIndex,setIndex,true)}</article>`;
}

function renderSettings() {
  setHeader("AJUSTES", "PREFERENCIAS");
  main.innerHTML = `<section class="panel"><label class="toggle"><span><strong>Sonido</strong><small class="muted"> Aviso corto al acabar el descanso</small></span><input type="checkbox" data-setting="sound" ${state.settings.sound ? "checked" : ""}></label>
    ${state.settings.sound ? `<button class="button secondary full" data-action="test-sound">PROBAR SONIDO</button>` : ""}
    <label class="toggle"><span><strong>Vibración</strong><small class="muted"> Si el dispositivo lo permite</small></span><input type="checkbox" data-setting="vibration" ${state.settings.vibration ? "checked" : ""}></label>
    <label class="toggle"><span><strong>Pantalla encendida</strong><small class="muted"> Durante la sesión activa, si el navegador lo permite</small></span><input type="checkbox" data-setting="keepAwake" ${state.settings.keepAwake !== false ? "checked" : ""}></label></section>
    ${Companion.settings()}${Personal.memory()}
    <section class="panel"><h2>Doble progresión</h2><div class="set-inputs"><label class="input-suffix">Incremento tren superior<input type="number" inputmode="decimal" min="0.1" step="0.5" data-setting="upperIncrement" value="${state.settings.upperIncrement}"><span>kg</span></label><label class="input-suffix">Incremento tren inferior<input type="number" inputmode="decimal" min="0.1" step="0.5" data-setting="lowerIncrement" value="${state.settings.lowerIncrement}"><span>kg</span></label></div></section>
    <section class="panel settings-actions"><h2>Tus datos</h2>${storageStatus()}${backupStatus()}<h3>Copias previas a importación o borrado</h3>${backupButtons()}<button class="button secondary" data-action="export">EXPORTAR DATOS</button><button class="button secondary" data-action="import">IMPORTAR DATOS</button><button class="button danger" data-action="clear-data">BORRAR DATOS ACTUALES</button><p class="small muted">Los datos nunca salen de este navegador salvo cuando tú exportas una copia.</p></section>`;
}

function beginSession() {
  const day = dayById(selectedDayId); if (!day || state.activeSession) return;
  state.activeSession = createSession(day); if (!persist()) return; route = "session"; render();
}

function updateInput(input) {
  const s = state.activeSession; if (!s) return;
  const exercise = s.exercises[Number(input.dataset.exercise)];
  const collection = input.dataset.series === "warmup" ? exercise?.warmupSets : exercise?.workingSets;
  const set = collection?.[Number(input.dataset.set)]; if (!set) return;
  let value = input.value.trim();
  if (value !== "") { const n = Number(value); if (!Number.isFinite(n) || n < 0) value = ""; else if (["reps","repsRight"].includes(input.dataset.field)) value = String(Math.floor(n)); }
  const changed=set[input.dataset.field]!==value;
  recordEntry(s,exercise,set,input.dataset,value);
  // El evento change al perder el foco repite input. No quitar el botón que se está pulsando.
  if (persist() && changed && input.dataset.series==="working") refreshCoach(input,exercise);
}
function recordEntry(s,exercise,set,data,value) {
  if (data.series==="working" && value!=="") Mentor.capture(exercise,+data.exercise,+data.set,set);
  set[data.field]=value;
  if (untouched(set)) delete set.coachGoal;
  s.entryPosition={exercise:Number(data.exercise),set:Number(data.set),series:data.series==="warmup"?"warmup":"working"};
  if ("variant" in exercise) {
    if (untouched(set)) delete set.variant;
    else set.variant ??= exercise.variant;
  }
}

function updateHistoryInput(input) {
  if(!historyDraft)return;
  const exercise=historyDraft.exercises[Number(input.dataset.exercise)];
  const collection=input.dataset.series==="warmup"?exercise?.warmupSets:exercise?.workingSets;
  const set=collection?.[Number(input.dataset.set)];if(!set)return;
  let value=input.value.trim();
  if(value!==""){const number=Number(value);if(!Number.isFinite(number)||number<0)value="";else if(["reps","repsRight"].includes(input.dataset.historyField))value=String(Math.floor(number));}
  set[input.dataset.historyField]=value;
}

function toggleSet(exIndex, setIndex, reviewed=false) {
  const s = state.activeSession, ex = s?.exercises[exIndex], set = ex?.workingSets[setIndex]; if (!set) return;
  if(exerciseStatus(ex)==="skipped")return;
  if (!set.completed && "repsRight" in set && (!set.repsRight || !Number.isInteger(Number(set.repsRight)) || Number(set.repsRight) <= 0)) {
    notify("Introduce las repeticiones de ambas piernas"); return;
  }
  if (!set.completed && (set.weight === "" || Number(set.weight) < 0 || !Number.isInteger(Number(set.reps)) || Number(set.reps) <= 0)) { notify("Introduce un peso y repeticiones válidos"); return; }
  if (!reviewed && !set.completed) return Equipment.confirm([{ex,set}],()=>{
    if (s===state.activeSession && !s.pausedAt && !set.completed) toggleSet(exIndex,setIndex,true);
  });
  set.completed = !set.completed; set.completedAt = set.completed ? new Date().toISOString() : null;
  if (set.completed) {
    const exerciseDone = ex.workingSets.every(item=>item.completed);
    ex.status=exerciseDone?"completed":"active";
    const next = exerciseDone ? nextAvailableExercise(s,exIndex,true) : -1;
    if (exerciseDone && next < 0) {
      s.currentExercise = exIndex;
      stopTimer(false);
    } else {
      if (exerciseDone) makeExerciseCurrent(s,next);else makeExerciseCurrent(s,exIndex);
      if (state.settings.sound) void armTimerAudio();
      startTimer(exerciseDone ? (ex.transitionRestSeconds ?? ex.restSeconds) : ex.restSeconds, exIndex, exerciseDone ? "between-exercises" : "between-sets", exerciseDone ? next : null);
    }
  } else {
    delete set.beganAt;
    if (ex.workingSets[setIndex+1]) delete ex.workingSets[setIndex+1].beganAt;
    ex.status=ex.workingSets.some(item=>item.completed)?"active":"pending";
    makeExerciseCurrent(s,exIndex);
  }
  const saved=persist(); renderSession();
  if (saved && set.completed) Live.completed(s,ex,setIndex);
  if (s.guided && set.completed) main.querySelector(".current .coach")?.scrollIntoView({block:"start"});
}

function toggleWarmup(exIndex, setIndex) {
  const session=state.activeSession,exercise=session?.exercises[exIndex],set=exercise?.warmupSets[setIndex];
  if(!set||exerciseStatus(exercise)==="skipped"||set.status==="skipped")return;
  if(set.status!=="completed"&&(set.weight===""||set.reps===""||Number(set.weight)<0||!Number.isInteger(Number(set.reps)))){notify("Introduce un peso y repeticiones válidos");return;}
  const completing=set.status!=="completed";
  delete set.warmFeeling;
  set.status=completing?"completed":"pending";set.completed=completing;set.completedAt=completing?new Date().toISOString():null;set.skippedByExercise=false;
  makeExerciseCurrent(session,exIndex);
  if(completing){
    const nextIndex=exercise.warmupSets.findIndex((candidate,index)=>index>setIndex&&candidate.status==="pending");
    const nextLabel=nextIndex>=0?`Aproximación ${nextIndex+1}`:"Serie efectiva 1";
    if(state.settings.sound)void armTimerAudio();
    startTimer(set.restSeconds||exercise.restSeconds,exIndex,"warmup",null,setIndex,nextLabel);
  }
  persist();renderSession();
  if (completing) main.querySelector(".current .warm-check")?.scrollIntoView({block:"center"});
}

function skipWarmup(exIndex,setIndex){
  const exercise=state.activeSession?.exercises[exIndex],set=exercise?.warmupSets[setIndex];
  if(!set||exerciseStatus(exercise)==="skipped"||set.status!=="pending")return;
  set.status="skipped";set.completed=false;set.completedAt=null;set.skippedByExercise=false;persist();renderSession();notify(`Aproximación A${set.number} omitida`);
}

function recoverWarmup(exIndex,setIndex){
  const exercise=state.activeSession?.exercises[exIndex],set=exercise?.warmupSets[setIndex];
  if(!set||exerciseStatus(exercise)==="skipped"||set.status!=="skipped")return;
  set.status="pending";set.completed=false;set.completedAt=null;set.skippedByExercise=false;persist();renderSession();notify(`Aproximación A${set.number} recuperada`);
}

function selectWarmupVariant(exIndex,variantId){
  const session=state.activeSession,exercise=session?.exercises[exIndex],programExercise=activeDay()?.exercises.find(item=>item.id===exercise?.id);
  const variant=programExercise?.warmupVariants?.find(item=>item.id===variantId);if(!variant||exercise.warmupVariantId===variantId)return;
  const apply=()=>{const timer=session.timer;if(timer.status!=="idle"&&timer.kind==="warmup"&&timer.exerciseIndex===exIndex)stopTimer(false);exercise.warmupVariantId=variant.id;exercise.warmupVariantLabel=variant.label;exercise.warmupSets=createWarmupSets(variant.sets);persist();renderSession();notify(`Aproximación adaptada a ${variant.label}`);};
  const touched=exercise.warmupSets.some(set=>set.status!=="pending"||set.weight!==""||set.reps!=="");
  if(touched)showModal("¿Cambiar la variante?","Se reemplazarán las aproximaciones registradas para este ejercicio.",[{label:"VOLVER"},{label:"CAMBIAR VARIANTE",action:apply}]);else apply();
}

function startTimer(seconds, exerciseIndex, kind = "between-sets", nextExerciseIndex = null, warmupIndex = null, nextSetLabel = "") {
  Companion.stop();
  delete state.activeSession.timer.extraChoice;
  const timer = state.activeSession.timer;
  timer.status = "running"; timer.kind = kind; timer.durationMs = seconds * 1000; timer.remainingMs = timer.durationMs; timer.endTimestamp = Date.now() + timer.remainingMs; timer.exerciseIndex = exerciseIndex; timer.exerciseName = state.activeSession.exercises[exerciseIndex]?.name || ""; timer.warmupIndex=kind==="warmup"?warmupIndex:null;timer.nextSetLabel=kind==="warmup"?nextSetLabel:"";timer.nextExerciseIndex = kind === "between-exercises" ? nextExerciseIndex : null; timer.nextExerciseName = state.activeSession.exercises[timer.nextExerciseIndex]?.name || ""; persist();
}
function timerRemaining(timer) { return timer.status === "running" && timer.endTimestamp ? Math.max(0, timer.endTimestamp - Date.now()) : Math.max(0, timer.remainingMs || 0); }
function adjustTimer(deltaMs) {
  const t = state.activeSession?.timer; if (!t || t.status === "idle") return;
  const remaining = Math.max(0, timerRemaining(t) + deltaMs); t.remainingMs = remaining; if (t.status === "running") t.endTimestamp = Date.now() + remaining; persist(); tickTimer();
}
function pauseTimer() { const t=state.activeSession?.timer; if (!t||t.status!=="running") return; t.remainingMs=timerRemaining(t);t.endTimestamp=null;t.status="paused";persist();renderTimer(); }
function resumeTimer() { const t=state.activeSession?.timer; if (!t||t.status!=="paused") return;if(state.settings.sound)void armTimerAudio();t.status="running";t.endTimestamp=Date.now()+t.remainingMs;persist();renderTimer(); }
function resetTimer() { const t=state.activeSession?.timer;if(!t||t.status==="idle")return;t.remainingMs=t.durationMs;t.status="running";t.endTimestamp=Date.now()+t.durationMs;persist();renderTimer(); }
function stopTimer(persistChange=false) { Companion.clearOffer();Companion.stop();clearInterval(timerInterval);timerInterval=null;releaseTimerAudio();const t=state.activeSession?.timer;if(t){t.status="idle";t.kind=null;t.remainingMs=0;t.endTimestamp=null;t.exerciseIndex=null;t.exerciseName="";t.warmupIndex=null;t.nextSetLabel="";t.nextExerciseIndex=null;t.nextExerciseName="";if(persistChange)persist();}timerDock.classList.add("hidden"); }
function stopTimerUiOnly() { clearInterval(timerInterval); timerInterval=null; }
function renderTimer() {
  clearInterval(timerInterval); timerInterval=null; const t=state.activeSession?.timer;
  if (!t || t.status === "idle" || state.activeSession.pausedAt || storage.readError) { timerDock.classList.add("hidden"); return; }
  timerDock.classList.remove("hidden"); tickTimer();
  if (t.status === "running") timerInterval=setInterval(tickTimer,250);
}
function tickTimer() {
  const t=state.activeSession?.timer;if(!t||t.status==="idle")return;
  const remaining=timerRemaining(t), seconds=Math.ceil(remaining/1000), finished=remaining<=0;
  const layout = JSON.stringify([t.status, finished, t.kind, t.exerciseName, t.warmupIndex, t.nextExerciseName, t.nextSetLabel]);
  const clock = timerDock.querySelector(".timer-time");
  if (clock && timerDock.dataset.layout === layout && !finished) {
    const time = formatTime(seconds);
    if (clock.textContent !== time) clock.textContent = time;
    return;
  }
  timerDock.dataset.layout = layout;
  const kind=t.kind==="warmup"?"DESCANSO DE APROXIMACIÓN":t.kind==="between-exercises"?"DESCANSO ENTRE EJERCICIOS":"DESCANSO ENTRE SERIES";
  const exerciseLabel=t.kind==="between-exercises"?"EJERCICIO TERMINADO":t.kind==="warmup"?`APROXIMACIÓN A${Number(t.warmupIndex)+1}`:"EJERCICIO";
  const exercise=`<p class="timer-context"><span>${exerciseLabel}</span>${escapeHtml(t.exerciseName||state.activeSession.exercises[t.exerciseIndex]?.name||"")}</p>`;
  const next=t.kind==="between-exercises"?`<p class="timer-next"><span>SIGUIENTE</span>${escapeHtml(t.nextExerciseName||"Sin ejercicios pendientes")}</p>`:t.kind==="warmup"?`<p class="timer-next"><span>SIGUIENTE</span>${escapeHtml(t.nextSetLabel||"Serie efectiva 1")}</p>`:"";
  timerDock.classList.toggle("finished",finished);
  timerDock.innerHTML=`<div class="timer-main"><div><span class="eyebrow">${kind}</span><div class="timer-time">${formatTime(seconds)}</div>${t.status==="paused"?`<span class="badge">EN PAUSA</span>`:""}${finished?`<span class="badge accent">TERMINADO</span>`:""}</div><button class="button" data-action="${t.status==="paused" ? "timer-resume" : "timer-pause"}" ${finished ? "disabled" : ""}>${t.status==="paused" ? "REANUDAR" : "PAUSAR"}</button></div>${exercise}${next}<div class="timer-controls"><button data-action="timer-minus">−30 s</button><button data-action="timer-plus">+30 s</button><button data-action="timer-reset">REINICIAR</button><button data-action="timer-skip">OMITIR</button></div>`;
  if(finished&&t.status==="running"){Companion.clearOffer();t.status="finished";t.remainingMs=0;t.endTimestamp=null;clearInterval(timerInterval);timerInterval=null;if(persist()){signalTimerEnd();Companion.announce();}}
}
function signalTimerEnd(){if(state.settings.vibration&&navigator.vibrate)navigator.vibrate([180,80,180]);if(state.settings.sound)void playTimerAlert(true);else releaseTimerAudio();}

async function armTimerAudio(){
  if(!state.settings.sound){releaseTimerAudio();return false;}
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx){console.warn("Web Audio no está disponible; el aviso visual seguirá funcionando.");return false;}
  try{
    if(!timerAudioContext||timerAudioContext.state==="closed")timerAudioContext=new Ctx();
    if(timerAudioContext.state==="suspended"||timerAudioContext.state==="interrupted")await timerAudioContext.resume();
    return timerAudioContext.state==="running";
  }catch(error){console.warn("No se pudo preparar el audio del temporizador:",error);return false;}
}

function releaseTimerAudio(){
  const context=timerAudioContext;timerAudioContext=null;
  if(context&&context.state!=="closed"){
    try{context.close().catch(error=>console.warn("No se pudo liberar el audio del temporizador:",error));}
    catch(error){console.warn("No se pudo liberar el audio del temporizador:",error);}
  }
}

async function playTimerAlert(releaseAfter=true){
  const context=timerAudioContext;
  if(!context){console.warn("El aviso sonoro no estaba preparado por una interacción del usuario.");return;}
  try{
    if(context.state==="suspended"||context.state==="interrupted")await context.resume();
    if(context.state!=="running")throw new Error(`AudioContext en estado ${context.state}`);
    const master=context.createGain();master.gain.value=1;master.connect(context.destination);
    const starts=[0,.28,.56],now=context.currentTime+.02;
    let cleaned=false;
    const cleanup=()=>{if(cleaned)return;cleaned=true;master.disconnect();if(releaseAfter && timerAudioContext === context)releaseTimerAudio();};
    starts.forEach((offset,index)=>{
      const oscillator=context.createOscillator(),gain=context.createGain(),start=now+offset,end=start+.16;
      oscillator.type="sine";oscillator.frequency.value=1050;
      gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.28,start+.018);gain.gain.setValueAtTime(.28,start+.11);gain.gain.exponentialRampToValueAtTime(.0001,end);
      oscillator.connect(gain).connect(master);oscillator.start(start);oscillator.stop(end+.01);
      if(index===starts.length-1)oscillator.onended=cleanup;
    });
    setTimeout(cleanup,1200);
  }catch(error){console.warn("No se pudo reproducir el aviso sonoro:",error);if(releaseAfter)releaseTimerAudio();}
}

function testTimerSound(){
  if(!state.settings.sound)return;
  const timerStatus=state.activeSession?.timer?.status;
  const keepArmed=timerStatus==="running"||timerStatus==="paused";
  void armTimerAudio().then(armed=>{if(armed)void playTimerAlert(!keepArmed);});
}

function commitSessionChange(nextState, nextRoute) {
  if (!storage.save(nextState)) return false;
  stopTimerUiOnly();
  releaseTimerAudio();
  state = nextState;
  route = nextRoute;
  render();
  return true;
}
function pauseSession() {
  const active = state.activeSession;
  if (!active || active.pausedAt) return;
  const s = structuredClone(active);
  s.pausedAt = Date.now();
  if (s.timer.status === "running") {
    s.timer.remainingMs = timerRemaining(s.timer);
    s.resumeRest = s.timer.remainingMs > 0;
    s.timer.status = s.resumeRest ? "paused" : "finished";
    s.timer.endTimestamp = null;
  }
  if (commitSessionChange({ ...state, activeSession: s }, "home")) notify("Entrenamiento en pausa");
}
function resumeSession() {
  const s = state.activeSession;
  if (!s) return;
  if (s.pausedAt) {
    const resumed = structuredClone(s);
    resumed.pausedMs = (resumed.pausedMs || 0) + Math.max(0, Date.now() - s.pausedAt);
    delete resumed.pausedAt;
    if (resumed.resumeRest && resumed.timer.status === "paused") {
      resumed.timer.status = "running";
      resumed.timer.endTimestamp = Date.now() + resumed.timer.remainingMs;
    }
    delete resumed.resumeRest;
    const next = { ...state, activeSession: resumed };
    if (!storage.save(next)) return;
    state = next;
  }
  if (state.settings.sound && state.activeSession.timer.status === "running") void armTimerAudio();
  route = "session";
  render();
  jumpToEntry();
}
function entryTarget(s) {
  if (!s || s.pausedAt) return null;
  const pos = s.entryPosition;
  const ex = s.exercises[pos?.exercise];
  const set = ex?.[pos?.series === "warmup" ? "warmupSets" : "workingSets"]?.[pos?.set];
  const pending = set && !set.completed && set.status !== "skipped" && !["skipped","completed"].includes(exerciseStatus(ex));
  const index = pending ? Number(pos.exercise) : Number(s.currentExercise);
  const current = s.exercises[index];
  if (!current || ["skipped","completed"].includes(exerciseStatus(current))) return null;
  const warmingUp = !current.workingSets.some(item => item.completed) && current.warmupSets.some(item => item.status === "pending");
  const series = pending ? pos.series : (warmingUp ? "warmup" : "working");
  const nextSet = pending ? Number(pos.set) : (warmingUp
    ? current.warmupSets.findIndex(item => item.status === "pending")
    : current.workingSets.findIndex(item => !item.completed));
  return nextSet<0?null:{index,series:series==="warmup"?"warmup":"working",set:nextSet};
}
function jumpToEntry() {
  if (route!=="session" || storage.readError) return;
  const target=entryTarget(state.activeSession);
  if (!target) return;
  const card=main.querySelector(`.exercise-card[data-exercise="${target.index}"]`);
  if (!card) return;
  card.open=true;
  const input=card.querySelector(`input[data-series="${target.series}"][data-set="${target.set}"]`);
  if (input) input.closest("details").open = true;
  (input || card).scrollIntoView({ block: "center" });
}
function cancelActiveSession(){
  const active = state.activeSession;
  if (!active) return;
  showModal("¿Cancelar este entrenamiento?", "Se descartará esta sesión en curso. El ciclo seguirá en el mismo entrenamiento.", [
    {label:"VOLVER"}, {label:"CANCELAR ENTRENAMIENTO", className:"danger", action:() => {
      if (state.activeSession !== active) return;
      if (commitSessionChange({ ...state, activeSession: null }, "home")) notify("Entrenamiento cancelado");
    }}
  ]);
}

function skipExercise(exIndex){
  const session=state.activeSession,exercise=session?.exercises[exIndex];
  if(!exercise||["completed","skipped"].includes(exerciseStatus(exercise)))return;
  showModal(`¿Saltar ${exercise.name}?`,"El ejercicio quedará como omitido y sus series no contarán como realizadas.",[{label:"VOLVER"},{label:"SALTAR EJERCICIO",className:"danger",action:()=>{
    const currentSession=state.activeSession,currentExercise=currentSession?.exercises[exIndex];
    if(!currentExercise||["completed","skipped"].includes(exerciseStatus(currentExercise)))return;
    const timer=currentSession.timer;
    const cancelOwnSetRest=timer.status!=="idle"&&["between-sets","warmup"].includes(timer.kind)&&timer.exerciseIndex===exIndex;
    const wasTransitionTarget=timer.status!=="idle"&&timer.kind==="between-exercises"&&timer.nextExerciseIndex===exIndex;
    if(cancelOwnSetRest)stopTimer(false);
    currentExercise.warmupSets.forEach(set=>{if(set.status==="pending"){set.status="skipped";set.completed=false;set.completedAt=null;set.skippedByExercise=true;}});
    currentExercise.status="skipped";
    const next=nextAvailableExercise(currentSession,exIndex,true);
    if(wasTransitionTarget){timer.nextExerciseIndex=next>=0?next:null;timer.nextExerciseName=next>=0?currentSession.exercises[next].name:"";}
    if(currentSession.currentExercise===exIndex||!["pending","active"].includes(exerciseStatus(currentSession.exercises[currentSession.currentExercise]))){currentSession.currentExercise=-1;if(next>=0)makeExerciseCurrent(currentSession,next);}
    persist();renderSession();notify(`${currentExercise.name} omitido`);
  }}]);
}

function recoverExercise(exIndex){
  const session=state.activeSession,exercise=session?.exercises[exIndex];if(!exercise||exerciseStatus(exercise)!=="skipped")return;
  exercise.status=exercise.workingSets.some(set=>set.completed)?"active":"pending";
  exercise.warmupSets.forEach(set=>{if(set.status==="skipped"&&set.skippedByExercise){set.status="pending";set.skippedByExercise=false;}});
  if(session.currentExercise<0||!["pending","active"].includes(exerciseStatus(session.exercises[session.currentExercise])))makeExerciseCurrent(session,exIndex);
  persist();renderSession();notify(`${exercise.name} recuperado`);
}

function beginHistoryEdit(sessionId){
  const session=state.history.find(item=>item.id===sessionId);if(!session)return;
  editingHistoryId=sessionId;historyDraft=structuredClone(session);renderHistory();
}

function saveHistoryEdit(sessionId){
  if(!historyDraft||editingHistoryId!==sessionId||historyDraft.id!==sessionId)return;
  const index=state.history.findIndex(session=>session.id===sessionId);if(index<0)return;
  const draft=historyDraft;
  Equipment.confirm(Equipment.finishedEntries(draft,state.history[index]),()=>{
    if (draft!==historyDraft || state.history[index]?.id!==sessionId) return;
    state.history[index]=structuredClone(draft);if(!persist())return;editingHistoryId=null;historyDraft=null;renderHistory();notify("Cambios guardados");
  });
}

function deleteHistorySession(sessionId){
  const session=state.history.find(item=>item.id===sessionId);if(!session)return;
  changeArchive(sessionId,false);
}

function finishSession() {
  const active = state.activeSession;
  if (!active || active.pausedAt) return;
  const result = sessionResult(active);
  const finish = () => Equipment.confirm(Equipment.finishedEntries(active),()=>{
    if (state.activeSession !== active || state.history.some(s => s.id === active.id)) return;
    const session = { ...structuredClone(active), result, finishedAt: new Date().toISOString(), timer: { status: "idle" } };
    delete session.guided; // Preferencia temporal para reanudar, no un dato deportivo.
    const next = { ...state, history: [session, ...state.history], activeSession: null };
    if (commitSessionChange(next, dayById(active.dayId) ? "home" : "history")) {
      notify("Entrenamiento guardado");
      Live.finish(session);
    }
  });
  if (result === "complete") return finish();
  const skipped = active.exercises.filter(ex => exerciseStatus(ex) === "skipped").map(ex => ex.name);
  const message = [`${completedSetCount(active)} de ${totalSetCount(active)} series efectivas realizadas.`,
    skipped.length ? "Ejercicios omitidos: " + skipped.join(", ") + "." : "",
    dayById(active.dayId) ? "Se guardará como parcial y el ciclo avanzará." : "Se guardará como parcial."].filter(Boolean).join("\n");
  showModal("¿Finalizar sesión parcial?", message, [{ label: "VOLVER" }, { label: "GUARDAR PARCIAL", action: finish }]);
}

function showModal(title, body, actions) {
  const dialog=document.querySelector("#modal");if(dialog.open)return;document.querySelector("#modal-title").textContent=title;document.querySelector("#modal-body").innerHTML=`<p class="muted">${escapeHtml(body)}</p>`;
  const area=document.querySelector("#modal-actions");area.replaceChildren();actions.forEach(a=>{const b=document.createElement("button");b.type="button";b.className=`button ${a.className||"secondary"}`;b.textContent=a.label;b.addEventListener("click",()=>{dialog.close();a.action?.();},{once:true});area.append(b);});dialog.showModal();
}

function downloadJson(json, name) {
  if (json === null) return;
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name + "-" + new Date().toISOString().slice(0,10) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportData() {
  downloadJson(storage.export(state), "entreno");
  if (storage.readError) return;
  try { localStorage.setItem("entreno.export.request",Insights.dateKey()); } catch { return; }
  if (route==="settings") renderSettings();
}
function backupButtons() {
  const copies = [[BACKUP_KEY, "COPIA ANTERIOR AL CICLO 3+1"], [IMPORT_BACKUP_KEY, "COPIA PREVIA A IMPORTACIÓN 1"]];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (adaptiveBackupKey(key)) copies.push([key, "COPIA PREVIA A V5" + (key === ADAPTIVE_BACKUP ? "" : " · "+key.split(".").pop())]);
    if (isNumberedImportBackup(key)) copies.push([key, "COPIA PREVIA A IMPORTACIÓN " + key.split(".").pop()]);
  }
  return copies
    .filter(([key]) => localStorage.getItem(key) !== null)
    .map(([key,label]) => `<button class="button secondary" data-action="download-backup" data-key="${key}">${label}</button>`).join("");
}
function isNumberedImportBackup(key) {
  return /^entreno\.backup\.before-import\.[1-9]\d*$/.test(key);
}
function adaptiveBackupKey(key) { return /^entreno\.backup\.before-adaptive(?:\.[1-9]\d*)?$/.test(key); }
function renderRecovery() {
  stopTimerUiOnly();
  syncWakeLock();
  timerDock.classList.add("hidden");
  setHeader("RECUPERAR DATOS", "ALMACENAMIENTO");
  let availableCopies = "";
  try { availableCopies = backupButtons(); } catch { /* El navegador puede haber bloqueado localStorage. */ }
  main.innerHTML = `<section class="panel settings-actions"><h2>Los datos guardados están protegidos</h2>
    <p>${escapeHtml(storage.readError)}</p><p>Descarga el JSON original antes de recuperar una copia desde un archivo. Si falta espacio, también puedes exportar los cambios de esta sesión en memoria.</p>
    <button class="button" data-action="download-original">DESCARGAR ORIGINAL</button>
    <button class="button secondary" data-action="export">EXPORTAR ESTADO EN MEMORIA</button>
    ${availableCopies}<button class="button secondary" data-action="import">IMPORTAR COPIA</button></section>`;
}
async function importData(file) {
  try {
    const imported = storage.import(await file.text());
    showModal("Importar datos", replaceWarning+" Las copias antiguas pueden no incluir las funciones nuevas.", [
      { label: "CANCELAR" }, { label: "IMPORTAR", action: () => {
        if (!storage.save(imported, true)) return;
        stopTimerUiOnly();
        releaseTimerAudio();
        state = imported;
        editingHistoryId = historyDraft = null;
        route = sessionRoute("settings");
        render();
        notify("Datos importados correctamente");
      }}
    ]);
  } catch (error) { notify(`Archivo no válido: ${error.message}`); }
}

document.addEventListener("click", event => {
  const button=event.target.closest("button");if(!button)return;const {action}=button.dataset;
  if(button.dataset.route){route=button.dataset.route;selectedDayId=null;render();return;}
  if(!storage.readError && button.dataset.pulse) return Interview.respond(button);
  if(!storage.readError && button.hasAttribute("data-remove-memory")) return Personal.forget(Number(button.dataset.removeMemory));
  if(!storage.readError && button.dataset.extra) return Companion.extend(button);
  if(!storage.readError && action==="voice-test") return Companion.test();
  if(!storage.readError && action==="voice-next") return Companion.announce(true);
  if(!storage.readError && button.dataset.try) return Forecast.simulate(button);
  if(!storage.readError && trackingAction(button))return;
  if(!storage.readError && action==="form-mark") return Mentor.mark(button);
  if(!storage.readError && button.dataset.adapt) return Adaptive.annotate(button);
  if(!storage.readError && action==="deload-mark") return Review.mark(button);
  if(!storage.readError && action==="guided" && state.activeSession && !state.activeSession.pausedAt) {
    const activeSession={...state.activeSession,guided:!state.activeSession.guided};
    if (replaceFeatureState({...state,activeSession})) renderSession();
    return;
  }
  if(!storage.readError && featureClick(button))return;
  if(action==="skip-optional")skipOptional();
  else if(action==="save-exercise-options")saveExerciseOptions(button);
  else if(action==="open-day"){selectedDayId=button.dataset.day;route="day";render();}
  else if(action==="start-session")beginSession(); else if(action==="resume-session")resumeSession();
  else if(action==="jump-set")jumpToEntry();
  else if(action==="pause-session")pauseSession();
  else if(action==="set-rir"){
    const session=state.activeSession, exercise=Number(button.dataset.exercise), index=Number(button.dataset.set);
    const ex=session?.exercises[exercise], set=ex?.workingSets[index];
    if(set){
      Mentor.capture(ex,exercise,index,set);
      set.actualRir=set.actualRir===button.dataset.value?"":button.dataset.value;
      session.entryPosition={exercise,set:index,series:"working"};
      if(untouched(set)) { delete set.variant;delete set.coachGoal; }
      else if(set.actualRir && "variant" in ex) set.variant ??= ex.variant;
      if(persist()) {
        button.parentElement.querySelectorAll("button").forEach(b=>b.classList.toggle("selected",b.dataset.value===set.actualRir));
        refreshCoach(button,ex);
      }
    }
  }
  else if(action==="toggle-set"){toggleSet(+button.dataset.exercise,+button.dataset.set);}
  else if(action==="toggle-warmup"){toggleWarmup(+button.dataset.exercise,+button.dataset.set);}
  else if(action==="skip-warmup")skipWarmup(+button.dataset.exercise,+button.dataset.set);else if(action==="recover-warmup")recoverWarmup(+button.dataset.exercise,+button.dataset.set);
  else if(action==="select-warmup-variant")selectWarmupVariant(+button.dataset.exercise,button.dataset.variant);
  else if(action==="exercise-info"){const info=state.activeSession?.exercises[+button.dataset.exercise]?.info;if(info)showModal("Aproximaciones del ejercicio",info,[{label:"ENTENDIDO",className:""}]);}
  else if(action==="skip-exercise")skipExercise(+button.dataset.exercise);else if(action==="recover-exercise")recoverExercise(+button.dataset.exercise);
  else if(action==="continue"){makeExerciseCurrent(state.activeSession,+button.dataset.exercise);persist();renderSession();document.querySelector(`[data-exercise="${button.dataset.exercise}"]`)?.scrollIntoView({behavior:"smooth"});}
  else if(action==="finish-session")finishSession();else if(action==="cancel-session")cancelActiveSession();else if(action==="timer-pause")pauseTimer();else if(action==="timer-resume")resumeTimer();else if(action==="timer-plus")adjustTimer(30000);else if(action==="timer-minus")adjustTimer(-30000);else if(action==="timer-reset")resetTimer();else if(action==="timer-skip")stopTimer(true);
  else if(action==="edit-history")beginHistoryEdit(button.dataset.session);else if(action==="cancel-history-edit"){editingHistoryId=null;historyDraft=null;renderHistory();}else if(action==="save-history-edit")saveHistoryEdit(button.dataset.session);else if(action==="delete-history")deleteHistorySession(button.dataset.session);
  else if(action==="history-rir"&&historyDraft){const set=historyDraft.exercises[+button.dataset.exercise]?.workingSets[+button.dataset.set];if(set){set.actualRir=set.actualRir===button.dataset.value?"":button.dataset.value;button.parentElement.querySelectorAll("button").forEach(item=>item.classList.toggle("selected",item.dataset.value===set.actualRir));}}
  else if(action==="test-sound")testTimerSound();
  else if(action==="download-original")downloadJson(localStorage.getItem(STORAGE_KEY),"entreno-original");
  else if(action==="download-backup" && ([BACKUP_KEY,IMPORT_BACKUP_KEY].includes(button.dataset.key) || isNumberedImportBackup(button.dataset.key) || adaptiveBackupKey(button.dataset.key)))downloadJson(localStorage.getItem(button.dataset.key),"entreno-copia");
  else if(action==="export")exportData();else if(action==="import")document.querySelector("#import-input").click();
  else if(action==="clear-data")showModal("Borrar datos actuales",replaceWarning,[{label:"CANCELAR"},{label:"BORRAR DATOS ACTUALES",className:"danger",action:resetCurrent}]);
});

document.addEventListener("change", event => {
  if(!storage.readError && event.target.matches("[data-voice]")) return Companion.toggle(event.target);
  if(!storage.readError && event.target.matches("[data-voice-mode]")) return Live.change(event.target);
  if(!storage.readError && event.target.matches("[data-hardest]")) return Interview.respond(event.target);
  if(!storage.readError && event.target.matches("[data-short-plan],[data-focus]")) return Forecast.refreshBudget();
  if(!storage.readError && trackingChange(event.target))return;
  if(!storage.readError && featureChange(event.target))return;
  const el=event.target;if(el.matches("input[data-field]"))updateInput(el);
  if(el.matches("input[data-history-field]"))updateHistoryInput(el);
  if(el.matches("input[data-setting]")){const key=el.dataset.setting;if(el.type==="checkbox")state.settings[key]=el.checked;else state.settings[key]=validPositive(el.value,state.settings[key]);if(key==="sound"&&!state.settings.sound)releaseTimerAudio();if(!persist())return;if(el.type!=="checkbox")el.value=state.settings[key];if(key==="sound")renderSettings();if(key==="thirdSquatSet")renderDay();}
  if(el.id==="import-input"&&el.files[0]){importData(el.files[0]);el.value="";}
});
document.addEventListener("input",event=>{if(event.target.matches("input[data-field]"))updateInput(event.target);if(event.target.matches("input[data-history-field]"))updateHistoryInput(event.target);});
document.querySelector("#back-button").addEventListener("click",()=>{route="home";selectedDayId=null;render();});
document.querySelector("#rir-info").addEventListener("click",()=>showModal("¿Qué es el RIR?","RIR son las repeticiones que aproximadamente podrías haber realizado antes del fallo.",[{label:"ENTENDIDO",className:""}]));
["visibilitychange","pageshow","focus"].forEach(name=>window.addEventListener(name,()=>{if(name!=="visibilitychange"||document.visibilityState==="visible"){if(route==="session")renderTimer();}}));
document.addEventListener("visibilitychange", refreshPlanning);
window.addEventListener("pageshow", refreshPlanning);
window.addEventListener("focus", refreshPlanning);
window.addEventListener("load", () => window.setInterval(refreshPlanning, 60000));
window.addEventListener("storage",event=>{if(event.key===STORAGE_KEY || event.key===null){
  stopTimerUiOnly(); releaseTimerAudio();
  state=storage.load(); editingHistoryId=historyDraft=null;
  document.querySelector("#modal").close();
  route=sessionRoute(route==="session"?"home":route);render();
}});

// Pantalla encendida solo con la sesión en curso en primer plano. El sistema la libera al ocultar la pestaña.
let wakeLock = null, wakeLockRequest = null, pageActive=true;
function wantsWakeLock() {
  return pageActive && !storage.readError && route === "session" && !!state.activeSession && !state.activeSession.pausedAt &&
    state.settings.keepAwake !== false && document.visibilityState === "visible";
}
function syncWakeLock() {
  if (typeof navigator.wakeLock?.request!=="function") return;
  if (!wantsWakeLock()) {
    const lock=wakeLock; wakeLock=null;
    if(lock && !lock.released) void lock.release().catch(()=>{});
    return;
  }
  if ((wakeLock && !wakeLock.released) || wakeLockRequest) return;
  wakeLockRequest = Promise.resolve().then(()=>wantsWakeLock()?navigator.wakeLock.request("screen"):null).then(lock => {
    if(!lock)return;
    wakeLock = lock;
    lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
    if (!wantsWakeLock()) syncWakeLock();
  }).catch(() => {}).finally(() => { wakeLockRequest = null; });
}
document.addEventListener("visibilitychange", syncWakeLock);
window.addEventListener("pagehide",()=>{pageActive=false;syncWakeLock();});
window.addEventListener("pageshow",()=>{pageActive=true;syncWakeLock();});
document.addEventListener("change", event => { if (event.target.matches?.('input[data-setting="keepAwake"]')) syncWakeLock(); });

// Pide al navegador que no borre localStorage/IndexedDB por falta de espacio o inactividad.
let storagePersisted = null;
function storageStatus() {
  if (storagePersisted === null) return '<p class="muted small" data-storage-status>Protección persistente no confirmada. Exporta copias fuera del navegador.</p>';
  return storagePersisted
    ? '<p class="muted small" data-storage-status>Almacenamiento persistente concedido. Reduce el riesgo de borrado automático; exporta copias igualmente.</p>'
    : '<p class="muted small" data-storage-status>Almacenamiento persistente no concedido. El navegador puede liberar espacio eliminando datos. Exporta copias.</p>';
}
async function requestPersistentStorage() {
  if (!navigator.storage?.persisted) return;
  try {
    storagePersisted = await navigator.storage.persisted() || (navigator.storage.persist ? await navigator.storage.persist() : false);
  } catch { storagePersisted = false; }
  if (route === "settings" && !storage.readError) {
    const status=main.querySelector("[data-storage-status]");
    if(status) status.outerHTML=storageStatus();
  }
}
void requestPersistentStorage();

if ("serviceWorker" in navigator && window.isSecureContext && ["http:","https:"].includes(location.protocol)) {
  navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>{
    notify("Modo sin conexión no disponible. El registro local sigue activo.");
  });
}
render();
