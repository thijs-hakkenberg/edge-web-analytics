export default {
  paths: ["features/**/*.feature"],
  import: ["tests/acceptance/**/*.ts"],
  strict: true,
  // Each process has a runtime of its own.
  parallel: Number(process.env.BDD_PARALLEL ?? 4),
};
