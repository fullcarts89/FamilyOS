import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Either } from '../../design/Avatar';
import type { PressState } from '../../design/Button';
import { Text } from '../../design/Text';
import { color, radius, shadow, space, touch } from '../../design/tokens';
import type { WorkItem } from '../../lib/api';
import type { Person } from '../../lib/people';
import type { SettlePhase } from '../../lib/use-settle';
import type { MissedTurns, TodayList } from './lists';
import { MissedRow } from './MissedRow';
import { TaskRow } from './TaskRow';

type Row = { kind: 'missed'; missed: MissedTurns } | { kind: 'item'; item: WorkItem };

/** A list's late and due-today rows: routines with missed turns, then late, then today. */
function rowsOf(list: TodayList | undefined): Row[] {
  if (!list) return [];
  return [
    ...list.missed.map((missed) => ({ kind: 'missed' as const, missed })),
    ...[...list.groups.late, ...list.groups.today].map((item) => ({ kind: 'item' as const, item })),
  ];
}

/**
 * "On you", then "Shared": the signed-in person's own late and due-today things, and the shared
 * ones either of you can pick up, first, where they can act on them (tick, take it, move to
 * tomorrow, catch up a routine) without scrolling to the lists below. At most `limit` rows in
 * each, then "N more" to that list in Tasks. Nothing to show, nothing drawn.
 */
export function OnYou({
  me,
  list,
  shared,
  sharedColors,
  today,
  limit = 3,
  onComplete,
  onReopen,
  onAssign,
  onReschedule,
  onCatchUp,
  settling,
  contextOf,
}: {
  me: Person;
  list: TodayList | undefined;
  /** The shared list (owned by nobody: for either of you). */
  shared: TodayList | undefined;
  sharedColors?: [string, string];
  today: string;
  limit?: number;
  onComplete: (item: WorkItem) => void;
  onReopen: (item: WorkItem) => void;
  onAssign: (item: WorkItem, owner: string | null) => void;
  onReschedule: (item: WorkItem, dueOn: string, label: string) => void;
  onCatchUp: (missed: MissedTurns, how: 'done' | 'skip') => Promise<unknown>;
  settling: ReadonlyMap<string, SettlePhase>;
  contextOf: (item: WorkItem) => string | undefined;
}) {
  const mine = rowsOf(list);
  const ours = rowsOf(shared);
  if (mine.length === 0 && ours.length === 0) return null;

  const group = (
    rows: Row[],
    head: { title: string; sub: string; label: string; leading?: ReactNode },
    more: { text: (n: number) => string; section: string },
    divided: boolean,
  ) => {
    const shown = rows.slice(0, limit);
    const rest = rows.length - shown.length;
    return (
      <View style={divided && styles.divided} role="region" aria-label={head.label}>
        <View style={styles.head}>
          {head.leading}
          <Text variant="h3" role="heading" aria-level={2}>
            {head.title}
          </Text>
          <Text variant="meta" tone="muted">
            {head.sub}
          </Text>
        </View>
        {shown.map((r, i) =>
          r.kind === 'missed' ? (
            <MissedRow
              key={r.missed.key}
              missed={r.missed}
              today={today}
              onCatchUp={onCatchUp}
              last={i === shown.length - 1 && rest === 0}
            />
          ) : (
            <TaskRow
              key={r.item.id}
              item={r.item}
              today={today}
              onComplete={onComplete}
              onReopen={onReopen}
              onAssign={onAssign}
              onReschedule={onReschedule}
              postpone
              context={contextOf(r.item)}
              last={i === shown.length - 1 && rest === 0}
              settling={settling.get(r.item.id)}
            />
          ),
        )}
        {rest > 0 ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/tasks', params: { section: more.section } })}
            style={(s: PressState) => [styles.more, s.hovered && styles.moreHover]}
          >
            <Text variant="label">{more.text(rest)}</Text>
            <ArrowRight size={15} color={color.ink} strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.card}>
      {mine.length > 0
        ? group(
            mine,
            { title: 'On you', sub: 'Late and due today', label: 'On you: late and due today' },
            { text: (n) => `${n} more on your list`, section: me.id },
            false,
          )
        : null}
      {ours.length > 0
        ? group(
            ours,
            {
              title: 'Shared',
              sub: 'For either of you',
              label: 'Shared: late and due today',
              leading: <Either size={20} colors={sharedColors} />,
            },
            { text: (n) => `${n} more shared`, section: 'shared' },
            mine.length > 0,
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[1],
    boxShadow: shadow.card,
  },
  // "Shared" under "On you", in the same card.
  divided: {
    marginTop: space[2],
    paddingTop: space[3],
    borderTopWidth: 1,
    borderTopColor: color.hairline,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: space[3],
    paddingBottom: space[1],
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2] - 2,
    minHeight: touch,
    borderTopWidth: 1,
    borderTopColor: color.hairline,
  },
  moreHover: { opacity: 0.8 },
});
