<script setup lang="ts">
import theme from "vitepress/theme";

const Layout = theme.Layout;
</script>

<template>
  <Layout>
    <template #home-hero-image>
      <section class="quick-verify" aria-labelledby="quick-verify-title">
        <h2 id="quick-verify-title">From your project directory</h2>
        <pre><code>shipwitness verify --plan
shipwitness verify --approve
shipwitness report --format html</code></pre>
      </section>
    </template>
  </Layout>
</template>
