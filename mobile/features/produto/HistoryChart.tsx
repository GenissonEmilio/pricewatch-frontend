import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Snapshot } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { uiColors } from '@/components/ui';
import { chartPoints } from './historico';

const HEIGHT = 140;
const DOT = 12;
const LINE = 2;

export function HistoryChart({ snapshots }: { snapshots: Snapshot[] }) {
  const [width, setWidth] = useState(0);
  const points = chartPoints(snapshots);
  if (!points.length) return <Text style={styles.caption}>Sem preço numérico para representar no gráfico.</Text>;
  const first = points[0].time;
  const last = points[points.length - 1].time;
  const min = Math.min(...points.map(point => point.priceCents));
  const max = Math.max(...points.map(point => point.priceCents));
  const date = (time: number) => new Date(time).toLocaleDateString('pt-BR');
  // Centro de cada ponto dentro da área do gráfico.
  const dots = points.map(point => ({
    id: point.id,
    x: DOT / 2 + (last === first ? 0.5 : (point.time - first) / (last - first)) * (width - DOT),
    y: DOT / 2 + (max === min ? 0.5 : 1 - (point.priceCents - min) / (max - min)) * (HEIGHT - DOT),
  }));

  return <View accessibilityLabel={`Gráfico com ${points.length} captura${points.length === 1 ? '' : 's'}`}>
    <View style={styles.plot} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {[0.25, 0.5, 0.75].map(position => <View key={position} style={[styles.grid, { top: HEIGHT * position }]} />)}
      {width > DOT && dots.slice(1).map((dot, index) => <Segment key={dot.id} from={dots[index]} to={dot} />)}
      {width > DOT && dots.map(dot => <View key={dot.id} testID={`history-point-${dot.id}`} style={[styles.dot, { left: dot.x - DOT / 2, top: dot.y - DOT / 2 }]} />)}
    </View>
    <View style={styles.axis}>
      <Text style={styles.caption}>{date(first)}</Text>
      {first !== last && <Text style={styles.caption}>{date(last)}</Text>}
    </View>
    {points.length === 1 && <Text style={styles.caption}>Uma captura registrada; sem curva de tendência.</Text>}
  </View>;
}

type Position = { x: number; y: number };

// Desenha a linha entre dois pontos: uma barra fina, centralizada no meio do trecho e girada.
function Segment({ from, to }: { from: Position; to: Position }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return <View style={[styles.segment, {
    width: length,
    left: (from.x + to.x - length) / 2,
    top: (from.y + to.y - LINE) / 2,
    transform: [{ rotate: `${angle}rad` }],
  }]} />;
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT, position: 'relative' },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: uiColors.track },
  segment: { position: 'absolute', height: LINE, backgroundColor: uiColors.accent },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: uiColors.accent, borderWidth: 2, borderColor: uiColors.surface },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 },
  caption: { color: uiColors.muted, fontSize: 13 },
});
