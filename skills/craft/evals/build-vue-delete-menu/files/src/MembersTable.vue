<script setup lang="ts">
export type Member = { id: string; name: string; email: string; role: "Admin" | "Editor" | "Viewer" };

defineProps<{ members: Member[]; removeMember: (id: string) => Promise<void> }>();
const emit = defineEmits<{ changeRole: [id: string] }>();
</script>

<template>
  <table>
    <thead>
      <tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>
    </thead>
    <tbody>
      <tr v-for="member in members" :key="member.id">
        <td>{{ member.name }}</td>
        <td>{{ member.email }}</td>
        <td>{{ member.role }}</td>
        <td></td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
table { width: 100%; border-collapse: collapse; color: var(--text); }
th { text-align: start; font-weight: 500; color: var(--text-muted); }
th, td { padding: 12px; border-bottom: 1px solid var(--border); }
</style>
