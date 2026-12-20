<script setup lang="ts">
// Mounts the React demo into a Vue page. React is loaded only in the
// browser, so it stays out of the static HTML and the docs' first paint.
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = withDefaults(
  defineProps<{ rows?: number; variable?: boolean }>(),
  {
    rows: 100_000,
    variable: false,
  },
);

const host = ref<HTMLElement>();
let unmount: (() => void) | undefined;

onMounted(async () => {
  const [{ createElement }, { createRoot }, { DemoGrid }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("./demo/DemoGrid"),
  ]);
  if (!host.value) return;
  const root = createRoot(host.value);
  root.render(
    createElement(DemoGrid, { rows: props.rows, variable: props.variable }),
  );
  unmount = () => root.unmount();
});

onBeforeUnmount(() => unmount?.());
</script>

<template>
  <div ref="host" class="gw-demo-host">
    <p class="gw-status">Loading the demo…</p>
  </div>
</template>
