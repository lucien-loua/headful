<script setup lang="ts">
import { ref, watch } from "vue";

type Order = { id: string; number: string; customer: string; total: number };

const emit = defineEmits<{ open: [id: string] }>();
const query = ref("");
const orders = ref<Order[]>([]);
const loading = ref(false);

watch(query, async (q) => {
  loading.value = true;
  orders.value = [];
  try {
    const res = await fetch(`/api/orders?q=${q}`);
    orders.value = await res.json();
  } catch {}
  loading.value = false;
}, { immediate: true });
</script>

<template>
  <div class="search">
    <input v-model="query" placeholder="Search orders" />
    <div v-if="loading" class="spinner">Loading...</div>
    <p v-else-if="orders.length === 0">No orders yet. Create your first order.</p>
    <div v-for="order in orders" :key="order.id" class="row" @click="emit('open', order.id)">
      <span>{{ order.number }}</span>
      <span>{{ order.customer }}</span>
      <span>{{ order.total }} €</span>
    </div>
  </div>
</template>

<style scoped>
.search { width: 480px; }
input { width: 100%; padding: 8px; border: 1px solid var(--border); border-radius: var(--radius); outline: none; }
.spinner { height: 300px; text-align: center; }
.row { display: flex; justify-content: space-between; padding: 8px; cursor: pointer; transition: all 400ms ease-in; }
.row:hover { background: #eee; transform: scale(1.02); }
</style>
