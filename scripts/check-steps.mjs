// Fails when a step in features/ has no definition, or more than one. Runs nothing.
// Cucumber's own dry run lists undefined steps but still exits 0.
import { loadConfiguration, runCucumber } from "@cucumber/cucumber/api";

const { runConfiguration } = await loadConfiguration({ provided: { dryRun: true, format: ["summary:/dev/null"] } });
const text = new Map(), wrong = new Set(), failures = [];
let scenarios = 0, pending = 0;

const { support } = await runCucumber(runConfiguration, {}, (message) => {
  if (message.parseError) failures.push(message.parseError.message);
  if (message.undefinedParameterType) failures.push(message.undefinedParameterType.expression);
  if (message.pickle) {
    scenarios += 1;
    if (message.pickle.tags.some((tag) => tag.name === "@pending")) pending += 1;
    for (const step of message.pickle.steps) text.set(step.id, `${message.pickle.uri}: ${step.text}`);
  }
  for (const step of message.testCase?.testSteps ?? [])
    if (step.pickleStepId && step.stepDefinitionIds.length !== 1)
      wrong.add(`${step.stepDefinitionIds.length ? "ambiguous" : "undefined"}  ${text.get(step.pickleStepId)}`);
});

if (!scenarios || !support.stepDefinitions.length) failures.push("found no scenarios or no step definitions");
for (const line of [...failures, ...wrong]) console.error(line);
console.log(`${scenarios} scenarios, ${pending} pending, ${wrong.size} steps without exactly one definition`);
process.exitCode = failures.length || wrong.size ? 1 : 0;
