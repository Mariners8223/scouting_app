import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OpenForm } from '@/components/form/open-form';
import { QuestionField } from '@/components/form/question-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AppButton, ChoiceButtons, Row } from '@/components/ui/controls';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSync } from '@/context/sync-context';
import { useTemplates } from '@/context/templates-context';
import {
  answerQuestions,
  effectiveAnswer,
  isAnswered,
  isEmpty,
  missingBySection,
  orderedSections,
  sectionTitles,
  visibleAnswers,
  visibleQuestions,
} from '@/form/logic';
import type { Answers, FormSchema } from '@/form/types';
import { AccentContext, useTheme } from '@/hooks/use-theme';
import { downloadAppUpdate, restartApp } from '@/services/app-update';
import { KEYS, loadJson, saveJson } from '@/services/storage';
import { confirmAction, showMessage } from '@/services/dialogs';

type Draft = { schemaId: string; answers: Answers };

const templateLabel = (t: FormSchema) => `${t.year} · ${t.name}`;

export default function ScoutScreen() {
  useKeepAwake(); // Stops the screen from sleeping while scouting

  const theme = useTheme();
  const safeArea = useSafeAreaInsets();
  const { loading, active, templates, setActive, addSubmission, submissions } = useTemplates();
  const [picking, setPicking] = useState(false);
  const [opening, setOpening] = useState(false);
  const [updating, setUpdating] = useState(false);
  const { pendingCount, syncing, syncNow, lastError, refreshTemplates } = useSync();
  const [answers, setAnswers] = useState<Answers>({});
  const [tabId, setTabId] = useState<string>();
  const [showMissing, setShowMissing] = useState(false);
  /** Which template the answers belong to; the form waits until it matches the active one. */
  const [loadedFor, setLoadedFor] = useState<string>();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // The tab bar scrolls so the current tab is always in view.
  const tabRefs = useRef(new Map<string, unknown>());
  const activeId = active?.id;
  const draftLoaded = !!activeId && loadedFor === activeId;

  // When the app opens with a newer version on the site, offer to switch to it (scouters rarely press Update).
  useEffect(() => {
    downloadAppUpdate()
      .then((ready) => {
        if (!ready) return;
        confirmAction(
          'New app version ready',
          'Restart the app to use it? The form you are filling in is kept.',
          'Restart',
          restartApp,
        );
      })
      .catch(() => {}); // offline: try again next time
  }, []);

  // Brings the current tab into view, also when tabs move because the order changed (e.g. who won Auto).
  useEffect(() => {
    if (!tabId) return;
    // On the web (the PWA) a tab is a DOM element; elsewhere scrollIntoView is missing and nothing happens.
    const tab = tabRefs.current.get(tabId) as HTMLElement | null | undefined;
    tab?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [tabId, answers]);

  // Restore an unfinished form (e.g. after the app was closed mid-match).
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    loadJson<Draft>(KEYS.draft).then((draft) => {
      if (cancelled) return;
      setAnswers(draft?.schemaId === activeId ? draft.answers : {});
      setTabId(undefined);
      setShowMissing(false);
      setLoadedFor(activeId);
    });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  if (loading || !draftLoaded || !active) {
    return (
      <ThemedView style={styles.center}>
        {loading || active ? (
          <ActivityIndicator />
        ) : (
          <ThemedText>No form template yet. Create one in the Form Editor tab.</ThemedText>
        )}
      </ThemedView>
    );
  }

  const sections = orderedSections(active, answers);
  if (!sections.length) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText>This template has no tabs yet. Add some in the Form Editor tab.</ThemedText>
      </ThemedView>
    );
  }

  const titles = sectionTitles(active, answers);
  const index = Math.max(0, sections.findIndex((s) => s.id === tabId));
  const section = sections[index];
  const missing = missingBySection(active, answers);
  const missingSectionIds = new Set(missing.map((m) => m.section.id));
  const savedHere = submissions.filter((s) => s.schemaId === active.id).length;

  const updateAnswers = (next: Answers) => {
    setAnswers(next);
    saveJson(KEYS.draft, { schemaId: active.id, answers: next } satisfies Draft).catch((e) =>
      console.error('Failed to save draft', e),
    );
  };

  const goTo = (id: string) => {
    setTabId(id);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  /** Empties the form but keeps answers marked "keep after submit" (match number goes up after a save). */
  const resetForm = (advance: boolean) => {
    const kept: Answers = {};
    for (const q of answerQuestions(active)) {
      if (!q.keepAfterSubmit) continue;
      const value = effectiveAnswer(q, answers);
      if (advance && q.type === 'number' && typeof value === 'number') kept[q.id] = value + (q.step || 1);
      // A typed number (e.g. the match number) goes up by one too.
      else if (advance && q.asNumber && typeof value === 'string' && /^\d+$/.test(value.trim())) kept[q.id] = String(Number(value) + 1);
      else kept[q.id] = value;
    }
    updateAnswers(kept);
    setShowMissing(false);
    goTo(sections[0].id);
  };

  const submit = () => {
    if (missing.length) {
      setShowMissing(true);
      goTo(missing[0].section.id);
      showMessage(
        'Some answers are missing',
        missing.map((m) => `${titles.get(m.section.id)}: ${m.questions.length}`).join('\n'),
      );
      return;
    }
    const saved = addSubmission(active, visibleAnswers(active, answers));
    resetForm(true);
    showMessage(
      `Saved · key ${saved.id}`,
      'Saved on this device. It is sent to the spreadsheet as soon as there is internet. Open it again any time with Open and this key.',
    );
  };

  /** Anyone can do this, no code: the newest published forms, unsent forms, and a new version of the app itself. */
  const update = async () => {
    setUpdating(true);
    try {
      const [changed, appReady] = await Promise.all([
        refreshTemplates(true),
        downloadAppUpdate().catch(() => false),
        syncNow(),
      ]);
      if (changed === null) {
        showMessage('No connection', 'Couldn’t reach the spreadsheet. Try again with internet.');
      } else if (appReady) {
        confirmAction(
          'New app version ready',
          'Restart the app to use it? The form you are filling in is kept.',
          'Restart',
          restartApp,
        );
      } else {
        showMessage(changed.length ? 'Updated' : 'Everything is up to date', changed.length ? `New: ${changed.join(', ')}` : undefined);
      }
    } finally {
      setUpdating(false);
    }
  };

  const clear = () =>
    confirmAction('Clear form?', 'All answers in this form will be deleted.', 'Clear', () => resetForm(false));

  /** Changing the template needs no editor code; it only discards the form in progress. */
  const switchTemplate = (id: string) => {
    if (id === active.id) {
      setPicking(false);
      return;
    }
    const hasProgress = answerQuestions(active).some((q) => !q.keepAfterSubmit && !isEmpty(answers[q.id]));
    const doSwitch = () => {
      setPicking(false);
      setActive(id);
    };
    if (!hasProgress) {
      doSwitch();
      return;
    }
    confirmAction('Switch template?', 'The answers in the current form will be deleted.', 'Switch', doSwitch);
  };

  const isLast = index === sections.length - 1;
  // Buttons take the colour of the alliance being scouted (colorBy), once it is chosen.
  const allianceColor = active.colorBy?.colors[String(answers[active.colorBy.questionId] ?? '')];
  const accent = allianceColor ?? theme.accent;

  return (
    <AccentContext.Provider value={allianceColor}>
    <ThemedView style={[styles.container, { paddingTop: safeArea.top }]}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          {/* Tapping the form's name switches template too; no code needed. */}
          <Pressable accessibilityRole="button" onPress={() => setPicking(true)}>
            <ThemedText type="smallBold">{active.name} ▾</ThemedText>
          </Pressable>
          <ThemedText type="small" themeColor="textSecondary">
            {active.year} · {savedHere} saved on this device
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={syncNow} disabled={syncing || pendingCount === 0}>
            <ThemedText type="smallBold" style={{ color: pendingCount ? theme.danger : accent }}>
              {syncing
                ? `Sending ${pendingCount}…`
                : pendingCount
                  ? `${pendingCount} waiting for internet · tap to send`
                  : 'All forms sent ✓'}
            </ThemedText>
            {pendingCount && lastError ? (
              <ThemedText type="small" style={{ color: theme.danger }} numberOfLines={2}>
                {lastError}
              </ThemedText>
            ) : null}
          </Pressable>
        </View>
        <View style={styles.headerButtons}>
          <AppButton title={updating ? 'Updating…' : 'Update'} variant="ghost" small disabled={updating} onPress={update} />
          <AppButton title="Open" variant="ghost" small onPress={() => setOpening(true)} />
          <AppButton title="Switch" variant="ghost" small onPress={() => setPicking(true)} />
          <AppButton title="Clear" variant="ghost" small onPress={clear} />
        </View>
      </View>

      {opening ? <OpenForm onClose={() => setOpening(false)} /> : null}

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPicking(false)}>
          <Pressable style={[styles.picker, { backgroundColor: theme.background }]}>
            <ThemedText type="smallBold">Scout with template</ThemedText>
            <ChoiceButtons
              vertical
              options={templates.map(templateLabel)}
              selected={[templateLabel(active)]}
              onSelect={(option) => {
                const chosen = templates.find((t) => templateLabel(t) === option);
                if (chosen) switchTemplate(chosen.id);
              }}
            />
            {templates.length === 1 ? (
              <ThemedText type="small" themeColor="textSecondary">
                This is the only form on this phone. Update downloads the forms published for all phones.
              </ThemedText>
            ) : null}
            <Row style={{ flexWrap: 'nowrap' }}>
              <AppButton title="Cancel" onPress={() => setPicking(false)} style={{ flex: 1 }} />
              <AppButton
                title={updating ? 'Updating…' : 'Update forms'}
                disabled={updating}
                onPress={update}
                style={{ flex: 1 }}
              />
            </Row>
          </Pressable>
        </Pressable>
      </Modal>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabsScroll, { borderBottomColor: theme.border }]}
        contentContainerStyle={styles.tabs}>
        {sections.map((s) => {
          const selected = s.id === section.id;
          // Each part of the match has its own colour (Auto, Active, Inactive, Endgame).
          const color = s.color ?? accent;
          return (
            <Pressable
              key={s.id}
              ref={(node) => {
                tabRefs.current.set(s.id, node);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => goTo(s.id)}
              style={[
                styles.tab,
                {
                  borderBottomColor: selected ? color : 'transparent',
                  backgroundColor: selected ? `${color}22` : 'transparent',
                },
              ]}>
              <View style={[styles.tabMark, { backgroundColor: color }]} />
              <ThemedText
                type={selected ? 'smallBold' : 'small'}
                style={{ color: selected ? color : theme.textSecondary }}>
                {titles.get(s.id)}
              </ThemedText>
              {showMissing && missingSectionIds.has(s.id) ? (
                <View style={[styles.dot, { backgroundColor: theme.danger }]} />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {visibleQuestions(section, answers).map((q) => (
          <QuestionField
            key={q.id}
            question={q}
            answers={answers}
            onChange={(value) => updateAnswers({ ...answers, [q.id]: value })}
            showMissing={showMissing && !isAnswered(q, answers)}
          />
        ))}
      </ScrollView>

      <Row style={[styles.footer, { paddingBottom: safeArea.bottom + BottomTabInset + Spacing.two }]}>
        <AppButton
          title="Prev"
          disabled={index === 0}
          onPress={() => goTo(sections[index - 1].id)}
          style={{ flex: 1 }}
        />
        {isLast ? (
          <AppButton title="Save" variant="primary" onPress={submit} style={{ flex: 2 }} />
        ) : (
          <AppButton title="Next" variant="primary" onPress={() => goTo(sections[index + 1].id)} style={{ flex: 2 }} />
        )}
      </Row>
    </ThemedView>
    </AccentContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerTitle: {
    flexGrow: 1,
    flexBasis: 260,
  },
  // Wraps under the title on a phone, sits beside it on a wide screen.
  headerButtons: {
    flexDirection: 'row',
    marginLeft: 'auto',
  },
  // Real tabs: one line under all of them, the open one underlined and tinted in its colour.
  tabsScroll: {
    flexGrow: 0,
    borderBottomWidth: 1,
  },
  tabs: {
    paddingHorizontal: Spacing.two,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    minHeight: 46,
    paddingHorizontal: Spacing.three,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomWidth: 3,
    marginBottom: -1,
  },
  tabMark: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  picker: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.three,
    paddingBottom: Spacing.six,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  footer: {
    flexWrap: 'nowrap',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
});
