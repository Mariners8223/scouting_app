import type { Condition, FormSchema, Question } from './types';

/**
 * The 2026 match scouting form, copied from the AppSheet form in the
 * scouting training deck. It is only the starting point: everything here
 * can be changed from the Form Editor tab.
 *
 * Answers go to "Table Regular" in the team's scouting spreadsheet, the table the 2026 dashboards
 * read (it used to import the AppSheet data). Each of its columns has a named range with the
 * question id (team, climbLevel, ...), so every answer lands in the column AppSheet used, with the
 * same answer texts, and the dashboards keep working.
 */

const RATING = ['Good', 'Mid', 'Bad', "Didn't do"];
const ZONES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
/** Everything about how he played is only asked when the robot showed up. */
const PLAYED: Condition = { questionId: 'showedUp', op: 'notEquals', value: 'N' };

/** A real FRC team number: 1 to 5 digits, no leading zero. */
export const TEAM_NUMBER = {
  pattern: '^[1-9][0-9]{0,4}$',
  patternHint: 'Team number: digits only, e.g. 8223',
  numeric: true,
} as const;

/** Tab colours, so the scouter always sees which part of the match he is in. */
export const PHASE_COLORS = {
  auto: '#D97706', // amber
  active: '#16A34A', // green
  inactive: '#7C3AED', // purple
  endgame: '#0891B2', // teal
};

function doingDefense(prefix: string): Question[] {
  return [
    { id: `${prefix}DoingDefenseHeader`, type: 'header', label: '{team} doing defense' },
    {
      id: `${prefix}DefenseSuccess`,
      type: 'enum',
      label: 'How successful was he at defense',
      required: true,
      options: RATING,
      // A robot whose role was Defense did defend: no "Didn't do".
      optionsIf: { condition: { questionId: `${prefix}Role`, op: 'equals', value: 'Defense' }, options: ['Good', 'Mid', 'Bad'] },
    },
    {
      id: `${prefix}DefenseZone`,
      type: 'enum',
      label: 'Where did he defend?',
      options: ['Alliance zone', 'Neutral zone', 'Opponent alliance zone'],
      description: 'Alliance zone = his own alliance zone',
      showIf: { questionId: `${prefix}DefenseSuccess`, op: 'notEquals', value: "Didn't do" },
    },
  ];
}

/** Inactive shift: the hub is closed, so the robot passes, collects, steals or defends. */
function inactiveShift(prefix: string): Question[] {
  return [
    {
      id: `${prefix}Role`,
      type: 'enumList',
      label: 'Role',
      description: [
        'Passer: shoots fuel into his alliance zone, for his alliance to score later',
        'Rolling fuel: pushes fuel along the floor with the robot into his alliance zone, without shooting it',
        'Collector: collects fuel and keeps it to score in the next shift',
        'Thief: takes fuel from the other alliance',
        'Defense: blocks or pushes the other alliance’s robots',
        'None: didn’t do anything useful',
      ].join('\n'),
      required: true,
      options: ['Passer', 'Rolling fuel', 'Collector', 'Thief', 'Defense', 'None'],
    },
    ...doingDefense(prefix),
    {
      id: `${prefix}DefenseDescription`,
      type: 'longText',
      label: 'Describe his defense',
      showIf: { questionId: `${prefix}DefenseSuccess`, op: 'notEquals', value: "Didn't do" },
    },
  ];
}

function activeShift(prefix: string): Question[] {
  return [
    {
      id: `${prefix}Role`,
      type: 'enumList',
      label: 'Role',
      description: [
        'Cycler: collects fuel and shoots it into the hub, again and again',
        'Passer: shoots fuel into his alliance zone for his teammates',
        'Fuel Roller: pushes fuel along the floor with the robot toward his alliance, without shooting it',
        'Defense: blocks or pushes the other alliance’s robots',
        'Thief: takes fuel from the other alliance',
        'None: didn’t do anything useful',
      ].join('\n'),
      required: true,
      options: ['Passer', 'Fuel Roller', 'Cycler', 'Defense', 'Thief', 'None'],
    },
    {
      id: `${prefix}Cycles`,
      type: 'number',
      label: 'How many cycles',
      description: 'Cycle = collecting and emptying the hopper in any way',
      required: true,
      min: 0,
      step: 1,
    },
    { id: `${prefix}DefenseOnHeader`, type: 'header', label: 'Defense on {team}' },
    {
      id: `${prefix}DefenseOn`,
      type: 'enum',
      label: 'How did he manage?',
      required: true,
      options: ['Good', 'Mid', 'Bad', 'No Defense'],
    },
    {
      id: `${prefix}FightOrFlight`,
      type: 'enum',
      label: 'Fight or flight',
      description: 'Fight = pushed back against the defender, Flight = drove away from him',
      required: true,
      options: ['Fight', 'Flight', 'No defense'],
    },
    ...doingDefense(prefix),
    {
      id: `${prefix}PassingHeader`,
      type: 'header',
      label: 'Rolling fuel / passing',
      description:
        'Rolling fuel = pushing fuel along the floor with the robot toward his alliance zone, instead of shooting it.\nPassing (serving) = shooting or rolling fuel to his teammates instead of scoring it himself.',
    },
    {
      id: `${prefix}Passing`,
      type: 'enum',
      label: 'How good was he at serving',
      required: true,
      options: RATING,
    },
    {
      id: `${prefix}RolledFrom`,
      type: 'enum',
      label: 'Where did he roll fuel from?',
      description: 'Enemy = the opponent alliance zone',
      options: ['Neutral', 'Enemy'],
      showIf: { questionId: `${prefix}Passing`, op: 'notEquals', value: "Didn't do" },
    },
    {
      id: `${prefix}RolledTo`,
      type: 'enum',
      label: 'Where did he roll fuel to?',
      description: 'Alliance = his alliance zone',
      options: ['Alliance', 'Neutral'],
      showIf: { questionId: `${prefix}Passing`, op: 'notEquals', value: "Didn't do" },
    },
  ];
}

export const DEFAULT_SCHEMA: FormSchema = {
  id: 'match-2026',
  name: 'Match Scouting 2026',
  year: 2026,
  version: 1,
  updatedAt: '2026-10-23T00:00:00.000Z',
  spreadsheetId: '1zo34EcLqcVrL0khhelGs_KYZyS1D0BhZFjctMLwE9tk',
  sheetName: 'Table Regular',
  constants: { from: 'Mariners' },
  // Buttons take the colour of the alliance being scouted.
  colorBy: { questionId: 'alliance', colors: { Red: '#D93036', Blue: '#1F6FEB' } },
  sections: [
    {
      id: 'info',
      title: 'Info',
      questions: [
        {
          id: 'scouter',
          type: 'text',
          label: 'Scouter name',
          required: true,
          keepAfterSubmit: true,
        },
        {
          id: 'event',
          type: 'enum',
          label: 'Event',
          required: true,
          options: ['D1', 'D2', 'D3', 'D4', 'DCMP', 'Practice'],
          keepAfterSubmit: true,
        },
        {
          id: 'match',
          type: 'text', // typed in, not a counter (changed in the app)
          label: 'Match number',
          required: true,
          keepAfterSubmit: true,
          pattern: '^[1-9][0-9]{0,2}$',
          patternHint: 'Match number: digits only',
          numeric: true,
          asNumber: true, // the dashboards' Game Number column holds numbers
        },
        {
          id: 'team',
          type: 'text',
          label: 'Team number',
          description: 'The team written in the table, not the robot in that spot on the field',
          required: true,
          ...TEAM_NUMBER,
        },
        { id: 'alliance', type: 'enum', label: 'Alliance', required: true, options: ['Red', 'Blue'] },
        {
          id: 'showedUp',
          type: 'yesNo',
          label: 'Did the robot show up?',
          required: true,
        },
      ],
    },
    {
      id: 'auto',
      title: 'Auto',
      color: PHASE_COLORS.auto,
      showIf: PLAYED,
      questions: [
        {
          id: 'autoStart',
          type: 'enum',
          label: 'Start position',
          required: true,
          options: ['Trench', 'Bump', 'Hub'],
        },
        {
          id: 'autoCollection',
          type: 'enumList',
          label: 'Collection',
          description: 'Depot = fuel in zone 8/9 at the start, Outpost = human player zone, Neutral = zones 4+5',
          required: true,
          options: ['Depot', 'Outpost', 'Neutral', 'Nothing'],
        },
        {
          id: 'autoShotFrom',
          type: 'enumList',
          label: 'Where did he shoot from?',
          description: 'Tap the zones on the map (you can pick several). Non = he didn’t shoot.',
          required: true,
          options: [...ZONES, 'Non'],
          map: 'zones-2026',
        },
        {
          id: 'autoEndZone',
          type: 'enum',
          label: 'Where did he end up',
          description: 'Tap his zone on the map',
          required: true,
          options: ZONES,
          map: 'zones-2026',
        },
        { id: 'autoTowerHeader', type: 'header', label: 'Tower' },
        {
          id: 'autoTowerPosition',
          type: 'enum',
          label: 'To where did he climb?',
          required: true,
          options: ['Side', 'Side-Mid', 'Mid', "Didn't"],
        },
        {
          id: 'autoClimbSuccess',
          type: 'enum',
          label: 'Success?',
          required: true,
          options: ['Y', 'N', "Didn't climb"],
          showIf: { questionId: 'autoTowerPosition', op: 'notEquals', value: "Didn't" },
        },
        {
          id: 'autoWon',
          type: 'yesNo',
          label: 'Did his alliance win Auto?',
          description: 'Decides the order of the Active / Inactive tabs',
          required: true,
        },
      ],
    },
    // Four shifts. The alliance that won Auto is inactive in shifts 1 and 3 and active in 2 and 4 (the
    // order rule below); the tabs are numbered in that order: "Shift 1 · Inactive", "Shift 2 · Active"...
    { id: 'active1', title: 'Active', numberedAs: 'Shift', color: PHASE_COLORS.active, showIf: PLAYED, questions: activeShift('active1') },
    { id: 'inactive1', title: 'Inactive', numberedAs: 'Shift', color: PHASE_COLORS.inactive, showIf: PLAYED, questions: inactiveShift('inactive1') },
    { id: 'active2', title: 'Active', numberedAs: 'Shift', color: PHASE_COLORS.active, showIf: PLAYED, questions: activeShift('active2') },
    { id: 'inactive2', title: 'Inactive', numberedAs: 'Shift', color: PHASE_COLORS.inactive, showIf: PLAYED, questions: inactiveShift('inactive2') },
    {
      id: 'endgame',
      title: 'Endgame',
      color: PHASE_COLORS.endgame,
      showIf: PLAYED,
      questions: [
        {
          id: 'climbTime',
          type: 'number',
          label: 'Time for climbing (sec)',
          description: 'From under the tower until in the air and done moving',
          required: true,
          min: 0,
          step: 1,
        },
        {
          id: 'climbLevel',
          type: 'enum',
          label: 'Level',
          required: true,
          options: ['L3', 'L2', 'L1', "Didn't climb"],
        },
        {
          id: 'climbPosition',
          type: 'enum',
          label: 'To where did he climb?',
          required: true,
          options: ['Side', 'Side-Mid', 'Mid', "Didn't"],
        },
        {
          id: 'climbSuccess',
          type: 'enum',
          label: 'Success?',
          required: true,
          options: ['Y', 'N', "Didn't climb"],
          showIf: { questionId: 'climbPosition', op: 'notEquals', value: "Didn't" },
        },
      ],
    },
    {
      id: 'general',
      title: 'General',
      questions: [
        {
          id: 'collectionQuality',
          type: 'enum',
          label: 'How good was his collection',
          required: true,
          options: RATING,
          showIf: PLAYED,
        },
        {
          id: 'shootWhileCollect',
          type: 'yesNo',
          label: 'Shoot and collect at the same time',
          required: true,
          showIf: PLAYED,
        },
        { id: 'fell', type: 'yesNo', label: 'Fall', required: true, showIf: PLAYED },
        { id: 'wobble', type: 'yesNo', label: 'Wobble', required: true, showIf: PLAYED },
        {
          id: 'stuckOnBump',
          type: 'yesNo',
          label: 'Stuck on bump',
          required: true,
          showIf: PLAYED,
        },
        {
          id: 'disabled',
          type: 'yesNo',
          label: 'Disable / stopped moving',
          required: true,
          showIf: PLAYED,
        },
        {
          id: 'stuckOnFuel',
          type: 'yesNo',
          label: 'Stuck on fuel',
          required: true,
          showIf: PLAYED,
        },
        {
          id: 'comments',
          type: 'longText',
          label: 'Comments',
          description: 'In Hebrew only. If he fell, why? If he didn\'t show up, write it here.',
          required: true,
        },
        {
          id: 'cycleDescription',
          type: 'longText',
          label: 'Cycle description',
          description: 'What does a normal cycle of his look like? Where does he collect and shoot from?',
          showIf: PLAYED,
        },
        {
          id: 'servingComments',
          type: 'longText',
          label: 'Comments about his serving',
          description: 'How he drives while rolling or passing fuel: paths, speed, getting stuck',
          showIf: PLAYED,
        },
        {
          id: 'defenseDescription',
          type: 'longText',
          label: 'Comments about his defense',
          description: 'How he defended or blocked: pinning, blocking the bump or trench, stealing fuel',
          showIf: PLAYED,
        },
        {
          id: 'transitionComments',
          type: 'longText',
          label: 'Comments about defense on him',
          description: 'How did he handle robots that defended him?',
          showIf: PLAYED,
        },
      ],
    },
  ],
  orderRule: {
    questionId: 'autoWon',
    variants: {
      // Winning Auto means the alliance's hub starts inactive.
      Y: ['info', 'auto', 'inactive1', 'active1', 'inactive2', 'active2', 'endgame', 'general'],
      N: ['info', 'auto', 'active1', 'inactive1', 'active2', 'inactive2', 'endgame', 'general'],
    },
  },
};
