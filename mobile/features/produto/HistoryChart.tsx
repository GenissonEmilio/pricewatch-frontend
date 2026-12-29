import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Snapshot } from '@/api/contract.generated';
import { AppText, uiColors } from '@/components/ui';
import { chartPoints } from './historico';

const HEIGHT = 150;
const DOT = 12;
const LINE = 3;
const COLUMN = 4;

type Position = { x: number; y: number };

export function HistoryChart({ snapshots }: { snapshots: Snapshot[] }) {
  const [width, setWidth] = useState(0);
  const points = chartPoints(snapshots);
  if (!points.length) return <AppText variant="caption">Sem preço numérico para representar no gráfico.</AppText>;
  const first = points[0].time;
  const last = points[points.length - 1].time;
  const min = Math.min(...points.map(point => point.priceCents));
  const max = Math.max(...points.map(point => point.priceCents));
  const height = points.length === 1 ? 56 : HEIGHT;
  const date = (time: number) => new Date(time).toLocaleDateString('pt-BR');
  // Centro de cada ponto. O terço de baixo fica livre para a área preenchida aparecer.
  const dots = points.map(point => ({
    id: point.id,
    x: DOT / 2 + (last === first ? 0.5 : (point.time - first) / (last - first)) * (width - DOT),
    y: DOT / 2 + (max === min ? 0.5 : 1 - (point.priceCents - min) / (max - min)) * (height * 0.7 - DOT),
  }));

  return <View accessibilityLabel={`Gráfico com ${points.length} captura${points.length === 1 ? '' : 's'}`}>
    <View style={[styles.plot, { height }]} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > DOT && dots.length > 1 && <Area dots={dots} width={width} />}
      {width > DOT && dots.slice(1).map((dot, index) => <Segment key={dot.id} from={dots[index]} to={dot} />)}
      {width > DOT && dots.map((dot, index) => <View
        key={dot.id}
        testID={`history-point-${dot.id}`}
        style={[styles.dot, index === dots.length - 1 && styles.lastDot, { left: dot.x - DOT / 2, top: dot.y - DOT / 2 }]}
      />)}
    </View>
    <View style={styles.axis}>
      <AppText variant="caption">{date(first)}</AppText>
      {first !== last && <AppText variant="caption">{date(last)}</AppText>}
    </View>
    {points.length === 1 && <AppText variant="caption">Uma captura registrada; sem curva de tendência.</AppText>}
  </View>;
}

// Preenche abaixo da linha com colunas estreitas, cada uma na altura da linha naquele ponto.
function Area({ dots, width }: { dots: Position[]; width: number }) {
  const columns = Array.from({ length: Math.floor((width - DOT) / COLUMN) }, (_, index) => {
    const x = DOT / 2 + (index + 0.5) * COLUMN;
    const next = Math.max(1, dots.findIndex(dot => dot.x >= x));
    const from = dots[next - 1];
    const to = dots[next];
    const progress = to.x === from.x ? 0 : (x - from.x) / (to.x - from.x);
    return { x, y: from.y + progress * (to.y - from.y) };
  });
  return <>{columns.map(({ x, y }) => <View key={x} style={[styles.column, { left: x - COLUMN / 2, top: y }]} />)}</>;
}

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
  plot: { position: 'relative', overflow: 'hidden', borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
  column: { position: 'absolute', bottom: 0, width: COLUMN, backgroundColor: uiColors.accentSoft },
  segment: { position: 'absolute', height: LINE, borderRadius: LINE / 2, backgroundColor: uiColors.accent },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: uiColors.surface, borderWidth: 3, borderColor: uiColors.accent },
  lastDot: { backgroundColor: uiColors.lime, borderColor: uiColors.ink },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 },
});
