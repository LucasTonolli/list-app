<script setup lang="ts">
import { nextTick, ref } from 'vue'
import WelcomeScreen from './WelcomeScreen.vue'
import PairDeviceScreen from './PairDeviceScreen.vue'
import CreateIdentitySheet from './CreateIdentitySheet.vue'

defineProps<{
  onCreate: (displayName: string | undefined) => Promise<void>
  onPair: (code: string) => Promise<void>
}>()

type Step = 'welcome' | 'pair'

const step = ref<Step>('welcome')
const welcome = ref<InstanceType<typeof WelcomeScreen> | null>(null)
const pair = ref<InstanceType<typeof PairDeviceScreen> | null>(null)
const createSheet = ref<InstanceType<typeof CreateIdentitySheet> | null>(null)

/** Ao trocar de passo o foco vai para o título, para leitores de tela anunciarem a nova tela. */
async function goTo(next: Step) {
  step.value = next
  await nextTick()
  if (next === 'pair') pair.value?.focusHeading()
  else welcome.value?.focusHeading()
}
</script>

<template>
  <div class="access-flow">
    <WelcomeScreen
      v-if="step === 'welcome'"
      ref="welcome"
      @start="createSheet?.open()"
      @pair="goTo('pair')"
    />
    <PairDeviceScreen v-else ref="pair" :on-pair="onPair" @back="goTo('welcome')" />

    <CreateIdentitySheet ref="createSheet" :on-create="onCreate" />
  </div>
</template>
