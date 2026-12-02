<template>
  <footer id="footer" class="app-footer py-4 mt-auto border-top">
    <div class="container">
      <div class="row">
        <div class="col-md-6">
          <div>
            <strong>KLE-CAD</strong>
            <template v-if="commitUrl">
              {{ ' ' }}
              <a
                :href="commitUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-decoration-none"
                :title="`View commit ${shortSha} on GitHub`"
              >
                ({{ shortSha }})
              </a>
            </template>
          </div>
          Based on
          <a
            href="https://github.com/adamws/kle-ng"
            target="_blank"
            rel="noopener noreferrer"
            class="text-decoration-none"
          >
            kle-ng</a
          >
          (MIT)
          <br />
          Original
          <a
            href="https://www.keyboard-layout-editor.com/"
            target="_blank"
            rel="noopener noreferrer"
            class="text-decoration-none"
          >
            Keyboard Layout Editor
          </a>
        </div>
        <div class="col-md-6 text-end">
          <div class="footer-links">
            <a
              :href="GITHUB_REPO_URL"
              target="_blank"
              rel="noopener noreferrer"
              class="text-decoration-none"
            >
              Project GitHub</a
            ><br />
            <a
              :href="aboutUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="text-decoration-none"
              data-testid="footer-how-it-works"
            >
              How it works</a
            ><br />
            <a
              :href="`${GITHUB_REPO_URL}/issues`"
              target="_blank"
              rel="noopener noreferrer"
              class="text-decoration-none"
            >
              Report Issues</a
            ><br />
          </div>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { GITHUB_REPO_URL, commitUrl, shortSha } from '@/config/deployment'

const aboutUrl = `${import.meta.env.BASE_URL}about.html`
</script>

<style scoped>
/* Footer theme support */
.app-footer {
  background-color: var(--bs-tertiary-bg);
  color: var(--bs-body-color);
  margin-top: auto; /* Push footer to bottom */
}

/* Responsive adjustments */
@media (max-width: 767.98px) {
  .col-md-6.text-end {
    text-align: start !important;
    margin-top: 1rem;
  }

  .footer-links a {
    display: inline-block;
    margin-right: 1rem;
    margin-bottom: 0.25rem;
  }
}
</style>
