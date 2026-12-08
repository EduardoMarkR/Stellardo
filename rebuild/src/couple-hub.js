import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowLeftRight, CalendarDays, ChefHat, Gamepad2, HeartHandshake, HeartPulse, House, ListChecks,
  MessageCircle, Salad, ShoppingBasket, Target, Wallet } from 'lucide-react-native';
import { CoupleHero, EntryRow, FeatureTile, SectionHeading, relationshipTitle, tones } from './couple-ui';

const features = {
  games: { title: 'Jogos a dois', description: 'Cinco jogos, cada pessoa no seu celular.', icon: Gamepad2, tone: tones.plum },
  cooking: { title: 'Cozinhar a dois', description: 'Da despensa para a mesa.', icon: ChefHat, tone: tones.gold },
  fit: { title: 'Casal Fit', description: 'Planejem as refeições da semana.', icon: Salad, tone: tones.mint },
  chores: { title: 'Afazeres da casa', description: 'Dividam tarefas, limpeza e consertos.', icon: ListChecks, tone: tones.mint },
  market: { title: 'Lista de mercado', description: 'Organizem e marquem as compras juntos.', icon: ShoppingBasket, tone: tones.gold },
  dates: { title: 'Datas especiais', description: 'Guardem as datas e programem lembretes.', icon: CalendarDays, tone: tones.pink },
  coupleGoals: { title: 'Metas do casal', description: 'Acompanhem seus objetivos compartilhados.', icon: Target, tone: tones.plum },
  care: { title: 'Cuidado', description: 'Alergias, tipo sanguíneo e contatos de emergência.', icon: HeartPulse, tone: tones.pink },
  chat: { title: relationshipTitle, description: 'Um espaço para conversar em dupla.', icon: MessageCircle, tone: tones.pink },
  coach: { title: 'Educador financeiro', description: 'Vejam o resumo dos gastos e tirem dúvidas.', icon: Wallet, tone: tones.blue },
  shared: { title: 'Compartilhados', description: 'Vinculem as contas por código ou QR.', icon: ArrowLeftRight, tone: tones.blue },
};

const groups = [
  { title: 'Organização da casa', keys: ['chores', 'market', 'dates'], icon: House, tone: tones.mint },
  { title: 'Planos e cuidado', keys: ['coupleGoals', 'care', 'chat', 'coach', 'shared'], icon: HeartHandshake, tone: tones.pink },
];

export function CoupleHub({ onOpen }) {
  return <>
    <CoupleHero icon={HeartHandshake} title="Vida a dois" subtitle="Da rotina de casa aos planos que vocês querem realizar juntos." />
    <SectionHeading title="Momentos a dois" />
    <FeatureTile {...features.games} wide onPress={() => onOpen('games')} />
    <View style={styles.tiles}>
      <FeatureTile {...features.cooking} onPress={() => onOpen('cooking')} />
      <FeatureTile {...features.fit} onPress={() => onOpen('fit')} />
    </View>
    {groups.map(({ keys, ...group }) => <View key={group.title} style={styles.group}>
      <SectionHeading {...group} />
      {keys.map(key => <EntryRow key={key} {...features[key]} onPress={() => onOpen(key)} />)}
    </View>)}
  </>;
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 9 },
  group: { gap: 7, marginTop: 7 },
});
