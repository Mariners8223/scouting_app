import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FieldMap } from '@/components/form/field-map';
import { ChoiceButtons, LabeledInput } from '@/components/ui/controls';
import { Spacing } from '@/constants/theme';
import { FIELD_MAPS, viewOf } from '@/form/field-maps';
import { answerProblem, interpolate, optionsOf } from '@/form/logic';
import type { AnswerValue, Answers, Question } from '@/form/types';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  question: Question;
  answers: Answers;
  onChange: (value: AnswerValue | undefined) => void;
  /** Highlights a required question the scouter skipped. */
  showMissing?: boolean;
};

/** Renders one question of any type. Adding a new question type means adding a case here. */
export function QuestionField({ question, answers, onChange, showMissing }: Props) {
  const theme = useTheme();
  const value = answers[question.id];
  const label = interpolate(question.label, answers);
  const problem = answerProblem(question, answers);

  if (question.type === 'header') {
    return (
      <View style={styles.header}>
        <ThemedText type="smallBold" style={styles.headerText}>
          {label}
        </ThemedText>
        {question.description ? (
          <ThemedText type="small" themeColor="textSecondary">
            {interpolate(question.description, answers)}
          </ThemedText>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.question}>
      <ThemedText style={showMissing ? { color: theme.danger } : undefined}>
        {label}
        {question.required ? <ThemedText style={{ color: theme.accent }}> *</ThemedText> : null}
      </ThemedText>
      {question.description ? (
        <ThemedText type="small" themeColor="textSecondary">
          {interpolate(question.description, answers)}
        </ThemedText>
      ) : null}
      <Input question={question} answers={answers} value={value} onChange={onChange} />
      {problem ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {problem}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Yes is green and No is red, whatever the alliance colour. */
const YES_NO_COLORS = { Y: '#16A34A', N: '#D93036' };

function Input({
  question,
  answers,
  value,
  onChange,
}: {
  question: Question;
  answers: Answers;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue | undefined) => void;
}) {
  switch (question.type) {
    case 'enum':
    case 'yesNo':
    case 'enumList': {
      const options = question.type === 'yesNo' ? ['N', 'Y'] : optionsOf(question, answers);
      const many = question.type === 'enumList';
      const selected = many ? (Array.isArray(value) ? value : []) : typeof value === 'string' ? [value] : [];
      const select = (option: string) => {
        if (!many) onChange(value === option ? undefined : option); // tapping the selected option again clears it
        else onChange(selected.includes(option) ? selected.filter((o) => o !== option) : [...selected, option]);
      };
      const map = question.map ? FIELD_MAPS[question.map] : undefined;
      // e.g. the half of the field of the alliance being scouted
      const view = map ? viewOf(map, map.by ? answers[map.by] : undefined) : undefined;
      return (
        <>
          {view ? <FieldMap view={view} options={options} selected={selected} onSelect={select} /> : null}
          <ChoiceButtons
            options={options}
            selected={selected}
            onSelect={select}
            colors={question.type === 'yesNo' ? YES_NO_COLORS : undefined}
          />
        </>
      );
    }
    case 'number':
      return <Counter question={question} value={typeof value === 'number' ? value : undefined} onChange={onChange} />;
    case 'text':
    case 'longText':
      return (
        <LabeledInput
          value={typeof value === 'string' ? value : ''}
          onChangeText={(text) => onChange(text || undefined)}
          multiline={question.type === 'longText'}
          keyboardType={question.numeric ? 'number-pad' : undefined}
          inputMode={question.numeric ? 'numeric' : undefined}
        />
      );
    default:
      return null;
  }
}

function Counter({
  question,
  value,
  onChange,
}: {
  question: Question;
  value: number | undefined;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  const step = question.step || 1;
  const clamp = (n: number) => Math.min(question.max ?? Infinity, Math.max(question.min ?? -Infinity, n));
  const current = value ?? question.min ?? 0;

  const button = (text: string, delta: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={delta > 0 ? 'Increase' : 'Decrease'}
      onPress={() => onChange(clamp(current + delta))}
      style={({ pressed }) => [
        styles.counterButton,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, opacity: pressed ? 0.6 : 1 },
      ]}>
      <ThemedText type="subtitle">{text}</ThemedText>
    </Pressable>
  );

  return (
    <View style={styles.counter}>
      {button('−', -step)}
      <ThemedText type="subtitle" style={[styles.counterValue, value === undefined && { color: theme.textSecondary }]}>
        {current}
      </ThemedText>
      {button('+', step)}
    </View>
  );
}

const styles = StyleSheet.create({
  question: {
    gap: Spacing.two,
  },
  header: {
    marginTop: Spacing.three,
    gap: Spacing.one,
  },
  headerText: {
    fontSize: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  counterButton: {
    width: 72,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterValue: {
    minWidth: 64,
    textAlign: 'center',
  },
});
