<!-- Small glossy color orb that marks a project. Decorative: the name next to it
     carries the identity (never color alone). -->
<script lang="ts">
  interface Props {
    color: string;
  }

  let { color }: Props = $props();
</script>

<span class="swatch" style:--c={color} aria-hidden="true"></span>

<style>
  .swatch {
    display: inline-block;
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background:
      radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.85) 0 22%, transparent 24%), var(--c);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--c) 60%, black 10%);
  }
</style>
