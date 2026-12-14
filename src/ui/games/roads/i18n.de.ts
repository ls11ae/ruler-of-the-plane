import type { JunctionHint } from '../../../core/games/roads/junctions'
import type { Hint } from '../../../core/games/roads/mst'
import type { PlaneHint } from '../../../core/games/roads/plane'
import type { SpannerHint } from '../../../core/games/roads/spanner'

const km = (units: number) => `${units.toFixed(1).replace('.', ',')}\u00a0km`
/** A detour factor as shown (already rounded up to hundredths): "2,58×", "2×". */
const times = (factor: number) => `${String(factor).replace('.', ',')}×`

/** Texts of "Straßenbau" (German; the source of the dictionary type). */
export const de = {
  title: 'Straßenbau',
  subtitle: (i: number, n: number, villages: number) => `Karte ${i} von ${n} · ${villages} Orte`,
  setSubtitle: (set: string, i: number, n: number, places: number) => `${set} ${i} von ${n} · ${places} Orte`,
  randomSubtitle: (villages: number, seed: number) => `Zufallsdörfer · ${villages} Orte · Nr. ${seed}`,
  km,
  times,
  length: (units: number) => `Länge: ${km(units)}`,
  over: (percent: string) => `+${percent.replace('.', ',')} % über dem Optimum`,
  optimal: 'Optimal!',
  /** On the result, when a network up to 0.5 % longer than the shortest counted as optimal. */
  nearlyOptimal: (percent: string) =>
    `Optimal! Nur ${percent.replace('.', ',')} % länger als das kürzeste Netz – mit bloßem Auge kaum zu sehen.`,
  groups: (n: number) => (n === 2 ? 'Noch 2 Teile verbinden' : `Noch ${n} Teile verbinden`),
  start: 'Verbinde alle Orte',
  hintButton: 'Tipp',
  theoryButton: 'Theorie',
  restart: 'Neu',
  maps: 'Karten',
  board: (n: number) => `Karte mit ${n} Orten`,
  hintMouse: 'Von Ort zu Ort ziehen: Straße bauen · Straße anklicken: abreißen',
  hintTouch: 'Zwei Orte nacheinander antippen oder ziehen: Straße bauen · Straße antippen: abreißen',
  hints: {
    ring: 'Hier ist ein Ring: Die Straße mit dem Kreuz kann weg, alle Orte bleiben verbunden.',
    tooLong: 'Die Straße mit dem Kreuz ist zu lang: Kürzere Straßen verbinden dieselben Orte.',
    build: 'Bau die Straße mit dem Plus: die kürzeste, die zwei getrennte Teile verbindet.',
  } satisfies Record<NonNullable<Hint>['kind'], string>,
  howTo: [
    'Der König will alle Orte mit Straßen verbinden – aber Straßen sind teuer.',
    'Zieh von Ort zu Ort, um eine Straße zu bauen; klick eine Straße an, um sie abzureißen.',
    'Schaffst du das kürzeste Straßennetz? Oben siehst du, wie viel länger deins ist.',
  ],
  howToAnimation: 'Straßen werden zwischen den Orten gebaut, bis alle verbunden sind',
  stats: (units: number, hints: number, time: string) =>
    `${km(units)} · ${hints === 0 ? 'ohne Tipp' : hints === 1 ? '1 Tipp' : `${hints} Tipps`} · ${time}`,
  explanation: (n: number) => [
    'Der Computer nimmt die Straßen der Länge nach, die kürzeste zuerst, und überspringt jede, die einen Ring schließen würde (Kruskal, 1956).',
    `So entsteht das kürzeste Netz, ein „minimaler Spannbaum“: Für ${n} Orte braucht man genau ${n - 1} Straßen.`,
    'Deine Lösung prüft er, indem er die Längen vergleicht: Jedes Netz, das alles verbindet und so kurz ist, ist richtig.',
  ],
  kruskalAnimation: 'Kruskal: Straßen der Länge nach, Ringe werden übersprungen',
  replay: 'Nochmal zeigen',
  score: (time: string) => time,
  theory: {
    title: 'Theorie',
    close: 'Theorie schließen',
    tree: (n: number, roads: number) =>
      `Das kürzeste Netz hat keinen Ring: ${n} Orte brauchen genau ${n - 1} Straßen. Möglich wären ${roads}.`,
    kruskal:
      'Kruskal: Nimm die Straßen der Länge nach, die kürzeste zuerst. Überspringe jede, deren Orte schon verbunden sind.',
    step: 'Nächster Schritt',
    all: 'Alle Schritte',
    reset: 'Von vorn',
    status: (k: number, n: number) => `Schritt ${k} von ${n}`,
    taken: (len: string) => `${len}: gebaut`,
    skipped: (len: string) => `${len}: übersprungen, schließt einen Ring`,
    done: (len: string) => `Fertig: Das kürzeste Netz ist ${len} lang.`,
    check: 'So prüft der Computer auch deine Lösung: Verbindet sie alles und ist sie genauso kurz?',
  },
  picker: {
    title: 'Karten',
    random: 'Zufallsdörfer',
    map: (i: number) => `Karte ${i}`,
  },
  /** The tier screen: one sentence per tier (the set's name stands above it). */
  tierTeasers: {
    easy: 'Verbinde alle Orte mit möglichst wenig Straße.',
    medium: 'Kein Weg zwischen zwei Orten darf ein zu großer Umweg sein.',
    tricky: 'Straßen dürfen sich verzweigen: Wo lohnt sich eine Kreuzung?',
    hard: 'Selbst die Forschung weiß noch nicht, wie nah ein Computer dem besten Netz immer kommt.',
  },
  resume: (set: string, i: number) => `${set}, Karte ${i}`,
  /** The four sets of maps (the picker's sections). */
  sets: {
    mst: 'Von Ort zu Ort',
    spanner: 'Umwege',
    steiner: 'Kreuzungen',
    bichromatic: 'Zwei Sorten',
  },
  /** "Umwege": no route between two places may be more than t times the straight line (t-spanner). */
  spanner: {
    /** After the subtitle: the map's t. */
    limit: (t: string) => `Umweg bis ${t}`,
    start: (t: string) => `Verbinde alle Orte – Umwege höchstens ${t}`,
    worst: (factor: string, t: string) => `Größter Umweg: ${factor} – erlaubt ${t}`,
    allOk: (t: string) => `Alle Umwege höchstens ${t}`,
    /** Valid, but not the shortest: how much longer than the optimum (short: "Fertig" stands beside it). */
    allOkOver: (t: string, percent: string) => `Alle Umwege höchstens ${t} · +${percent.replace('.', ',')} %`,
    noRoute: 'keine Verbindung',
    finish: 'Fertig',
    hintMouse:
      'Von Ort zu Ort ziehen: Straße bauen · Straße anklicken: abreißen · Maus auf einen Ort: seine Umwege',
    hintTouch:
      'Zwei Orte nacheinander antippen oder ziehen: Straße bauen · Straße antippen: abreißen · Ort lange drücken: seine Umwege',
    hints: {
      build: 'Bau die Straße mit dem Plus: Sie verbindet zwei getrennte Teile.',
      detour: 'Bau die Straße mit dem Plus: Sie verkürzt den markierten Umweg.',
      remove: 'Die Straße mit dem Kreuz kann weg: Auch ohne sie ist kein Umweg zu groß.',
      notOptimal: 'Die Straße mit dem Kreuz gehört nicht zum kürzesten Netz.',
    } satisfies Record<NonNullable<SpannerHint>['kind'], string>,
    howTo: [
      'Jetzt soll niemand große Umwege fahren: Der Weg über die Straßen zwischen zwei Orten darf nur wenig länger sein als die Luftlinie. Wie viel, steht oben, etwa „Umweg bis 2×“.',
      'Bau Straßen wie bei „Von Ort zu Ort“. Der größte Umweg ist rot markiert; zeig auf einen Ort (oder drück lange darauf), um seine Umwege zu sehen.',
      'Ist kein Umweg zu groß, drück „Fertig“ – oder spar vorher noch Straße. Schlägst du den Computer?',
    ],
    howToAnimation:
      'Ein Straßennetz ohne Ring: Zwischen zwei Nachbarn ist der Weg viel zu lang, bis eine neue Straße sie verbindet',
    /** "Mensch gegen Maschine" on the result: the greedy computer's network against the player's. */
    versus: {
      human: (computer: string, you: string) => `Der Computer baut gierig ${computer} – du nur ${you}!`,
      draw: (computer: string, you: string) =>
        `Der Computer baut gierig ${computer} – du ${you}: Gleichstand!`,
      machine: (computer: string, you: string) =>
        `Der Computer baut gierig ${computer} – du ${you}. Das geht noch kürzer!`,
    },
    explanation: (detour: string, t: string) => [
      `Ohne die Regel hat das kürzeste Netz hier Umwege bis ${detour}.`,
      `Der Computer baut gierig: die Straßen der Länge nach, jede nur, wenn der Weg über die schon gebauten zu lang ist – so bleibt jeder Umweg höchstens ${t}, doch das kürzeste solche Netz zu finden ist NP-schwer (für diese kleinen Karten hat der Computer vorab alles durchprobiert).`,
      'Unser Lehrstuhl arbeitet an geometrischen Spanngraphen.',
    ],
    animation:
      'Der gierige Computer prüft die Straßen der Länge nach und baut eine nur, wenn der Weg über die gebauten zu lang ist; dann erscheint das kürzeste Netz',
    /** A decision of the greedy computer: the road's length, the detour without it, built or not. */
    step: (length: string, detour: string, taken: boolean) =>
      taken ? `${length}: Umweg ${detour} – gebaut` : `${length}: Umweg nur ${detour} – nicht nötig`,
    stepNone: (length: string) => `${length}: noch keine Verbindung – gebaut`,
    greedyDone: (length: string) => `Gierig: ${length}`,
    bestDone: (greedy: string, best: string) => `Gierig: ${greedy} · am kürzesten: ${best}`,
    theory: {
      name: 'Straßennetze, in denen kein Umweg größer als t ist, heißen geometrische Spanngraphen (t-Spanner).',
      greedy:
        'Gierig: Nimm die Straßen der Länge nach. Bau eine nur, wenn der Weg über die schon gebauten mehr als t-mal so lang ist wie sie.',
      done: (length: string) => `Fertig: Das gierige Netz ist ${length} lang.`,
      bound:
        'In der Ebene ist das gierige Netz nie mehr als einen festen Faktor länger als das kürzeste erlaubte (für ein festes t) – nur meist eben nicht das kürzeste.',
      hard: 'Das kürzeste erlaubte Netz zu finden ist NP-schwer. Für diese kleinen Karten hat der Computer vorab alle Möglichkeiten geschickt durchsucht.',
      chair: 'Unser Lehrstuhl arbeitet an geometrischen Spanngraphen.',
      /** Above the charts; the dashed line in each chart is the allowed detour. */
      chart: (t: string) =>
        `Die Umwege aller Paare, der größte zuerst. Über der Linie bei ${t} ist ein Umweg zu groß.`,
      mine: 'Dein Netz',
      greedyNet: 'Gierig',
      best: 'Am kürzesten',
      tree: 'Ohne Regel',
      /** Below a network's bars. */
      chartCaption: (name: string, length: string, largest: string) => `${name} · ${length} · bis ${largest}`,
      /** The chart for screen readers. */
      chartLabel: (name: string, length: string, largest: string) =>
        `${name}: ${length} lang, größter Umweg ${largest}`,
      /** A network that does not connect every place yet. */
      chartApart: (name: string, length: string) => `${name} · ${length} · noch nicht alles verbunden`,
    },
  },
  /** "Kreuzungen": roads may branch at junctions (Steiner tree). */
  steiner: {
    hintMouse:
      'Von Ort zu Ort ziehen: Straße · aufs freie Land ziehen: Kreuzung · Kreuzung anklicken, dann Ort oder Kreuzung: Straße · Kreuzung ziehen: verschieben · Straße anklicken: abreißen',
    hintTouch:
      'Ort oder Kreuzung antippen, dann Ort, Kreuzung oder freies Land: Straße · Kreuzung ziehen: verschieben · Straße antippen: abreißen',
    hints: {
      deadEnd: 'Die Straße mit dem Kreuz endet an einer Kreuzung, von der nichts weitergeht: Sie kann weg.',
      bend: 'An der Kreuzung mit dem Kreuz treffen sich nur zwei Straßen: Ohne den Knick wäre der Weg kürzer.',
      missing: 'Hier lohnt sich eine Kreuzung: Bau die Straße mit dem Plus bis zum gestrichelten Kreis.',
      extra: 'Die Kreuzung mit dem Kreuz braucht das kürzeste Netz nicht: Reiß ihre Straßen ab.',
      notOptimal: 'Die Straße mit dem Kreuz gehört nicht zum kürzesten Netz.',
      build: 'Bau die Straße mit dem Plus.',
      angle:
        'Schieb die Kreuzung im grünen Kreis: Am kürzesten wird es, wenn sich ihre Straßen unter 120° treffen.',
    } satisfies Record<NonNullable<JunctionHint>['kind'], string>,
    howTo: [
      'Jetzt darfst du Kreuzungen bauen: Zieh eine Straße von einem Ort aufs freie Land, dort entsteht eine Kreuzung.',
      'Zieh eine Kreuzung, um sie zu verschieben; an ihr siehst du die Winkel. Für eine Straße von einer Kreuzung aus klick oder tipp sie an, dann einen Ort oder eine andere Kreuzung.',
      'Mit Kreuzungen wird das Netz kürzer. Stimmen alle Winkel ungefähr, rutschen die Kreuzungen an ihren besten Platz.',
    ],
    howToAnimation: 'Drei Straßen treffen sich an einer Kreuzung, die an den besten Platz rutscht',
    /** All angles about 120°, but another shape of network: a local optimum. */
    otherShape: 'Alle Winkel stimmen – aber anders verbunden wird das Netz noch kürzer.',
    explanation: (places: number, shapes: number) => [
      'Am kürzesten wird das Netz, wenn sich an jeder Kreuzung genau drei Straßen unter 120° treffen (Steinerpunkte).',
      `Der Computer probiert jede mögliche Form des Netzes aus – bei ${places} Orten ${shapes === 1 ? 'eine Form' : `${shapes} Formen`} – und schiebt bei jeder die Kreuzungen, bis das Netz am kürzesten ist.`,
      'Bei vielen Orten geht das nicht mehr: Das kürzeste Netz mit Kreuzungen zu finden ist NP-schwer.',
    ],
    animation:
      'Die Kreuzungen rutschen an ihre besten Plätze, bis sich überall drei Straßen unter 120° treffen',
    theory: {
      rule: 'Eine Kreuzung lohnt sich nur, wenn sich dort drei Straßen unter 120° treffen. Solche Punkte heißen Steinerpunkte.',
      check:
        'Hat dein Netz dieselbe Form wie das kürzeste und stimmen alle Winkel bis auf 5°, rutschen die Kreuzungen an ihren besten Platz: Dann ist es optimal. Auch ein Netz anderer Form kann überall 120° haben und ist trotzdem länger.',
      compare: (mst: string, optimum: string, percent: string) =>
        `Ohne Kreuzungen ist das kürzeste Netz hier ${mst} lang, mit Kreuzungen ${optimum}: Ohne ist es ${percent.replace('.', ',')} % länger.`,
      bound:
        'Gilbert und Pollak vermuteten 1968: Ohne Kreuzungen ist das kürzeste Netz nie mehr als etwa 15 % länger (beim gleichseitigen Dreieck sind es 15,5 %). Bewiesen ist das bis heute nur für wenige Orte.',
      hard: 'Das kürzeste Netz mit Kreuzungen zu finden ist NP-schwer. Für diese kleinen Karten hat der Computer vorab jede mögliche Form durchprobiert.',
      showMst: 'Ohne Kreuzungen',
      showOptimum: 'Kürzestes Netz',
    },
  },
  /** "Zwei Sorten": every road joins a castle and a village, and no two roads cross. */
  plane: {
    hintMouse: 'Von einer Burg zu einem Dorf ziehen: Straße bauen · Straße anklicken: abreißen',
    hintTouch: 'Burg und Dorf nacheinander antippen oder ziehen: Straße bauen · Straße antippen: abreißen',
    refused: 'Jede Straße verbindet eine Burg mit einem Dorf – nie zwei Burgen oder zwei Dörfer.',
    crossing: (n: number) => (n === 1 ? 'Zwei Straßen schneiden sich' : `${n} Schnittpunkte`),
    hints: {
      crossing: 'Die Straße mit dem Kreuz schneidet eine andere: Eine von beiden muss weg.',
      notOptimal: 'Die Straße mit dem Kreuz gehört nicht zum kürzesten Netz ohne Schnittpunkte.',
      build: 'Bau die Straße mit dem Plus.',
    } satisfies Record<NonNullable<PlaneHint>['kind'], string>,
    howTo: [
      'Jetzt gibt es Burgen und Dörfer: Jede Straße verbindet eine Burg mit einem Dorf.',
      'Und keine zwei Straßen dürfen sich schneiden – Brücken kann der König nicht bezahlen.',
      'Schaffst du das kürzeste Netz? Schnittpunkte werden rot eingekreist.',
    ],
    howToAnimation: 'Straßen zwischen Burgen und Dörfern; eine schneidet eine andere und wird ersetzt',
    explanation: (crossings: number) => [
      `Ohne das Verbot ist es leicht: Kruskal nur mit Straßen zwischen Burg und Dorf. Doch dieses Netz hat hier ${crossings} Schnittpunkte.`,
      'Mit dem Verbot ist die Aufgabe NP-schwer (Borgelt und andere, 2009). Für diese Karten hat der Computer vorab alle Möglichkeiten geschickt durchsucht.',
      'Und „immer die kürzeste erlaubte Straße“ führt hier nicht zum kürzesten Netz.',
    ],
    animation:
      'Kruskal ohne Verbot baut Straßen mit Schnittpunkten; dann erscheint das kürzeste Netz ohne Schnittpunkte',
    animationFree: (length: string, crossings: number) =>
      `Ohne Verbot: ${length}, ${crossings} Schnittpunkte`,
    animationBest: (length: string) => `Ohne Schnittpunkte am kürzesten: ${length}`,
    theory: {
      freeTitle: 'Ohne Verbot',
      mineTitle: 'Dein Netz',
      free: (length: string, crossings: number) =>
        `Ohne das Verbot ist es leicht: Kruskal nur mit Straßen zwischen Burg und Dorf (${length}). Hier hat dieses Netz ${crossings} Schnittpunkte.`,
      greedy: (length: string) =>
        `Immer die kürzeste erlaubte Straße bauen ergibt hier ${length} – das ist nicht das kürzeste Netz.`,
      hard: 'Mit dem Verbot ist die Aufgabe NP-schwer (Borgelt und andere, 2009).',
      open: 'Wie viel länger das Netz ohne Schnittpunkte höchstens sein kann, ist offen: Bewiesen ist „höchstens O(log n)-mal so lang“ bei n Orten (Akitaya, Biniaz, Demaine, Kleist, Stock, Tóth, 2024). Ob ein fester Faktor reicht, weiß niemand.',
    },
  },
  time: (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')} min`,
}

export type RoadsTexts = typeof de
