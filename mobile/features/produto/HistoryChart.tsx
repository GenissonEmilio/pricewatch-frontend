import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Snapshot } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { chartPoints } from './historico';

const HEIGHT = 140;
const DOT = 10;

export function HistoryChart({ snapshots }: { snapshots: Snapshot[] }) {
  const [width, setWidth] = useState(0);
  const points = chartPoints(snapshots);
  if (!points.length) return <Text>Sem preço numérico para representar no gráfico.</Text>;
  const first = points[0].time;
  const last = points[points.length - 1].time;
  const min = Math.min(...points.map(point => point.priceCents));
  const max = Math.max(...points.map(point => point.priceCents));
  const date = (time: number) => new Date(time).toLocaleDateString('pt-BR');

  return <View accessibilityLabel={`Gráfico com ${points.length} captura${points.length === 1 ? '' : 's'}`}>
    <View style={styles.plot} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > DOT && points.map(point => {
        const x = last === first ? (width - DOT) / 2 : (point.time - first) / (last - first) * (width - DOT);
        const y = max === min ? (HEIGHT - DOT) / 2 : (1 - (point.priceCents - min) / (max - min)) * (HEIGHT - DOT);
        return <View key={point.id} testID={`history-point-${point.id}`} style={[styles.dot, { left: x, top: y }]} />;
      })}
    </View>
    <View style={styles.axis}>
      <Text>{date(first)}</Text>
      {first !== last && <Text>{date(last)}</Text>}
    </View>
    {points.length === 1 && <Text>Uma captura registrada; sem curva de tendência.</Text>}
  </View>;
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT, borderBottomWidth: 1, borderLeftWidth: 1, borderColor: '#888', position: 'relative' },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: '#356bc0' },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
