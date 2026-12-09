/**
 * Unit tests for the `form-control-has-label` rule.
 *
 * @packageDocumentation
 */
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

import { formControlHasLabelRule } from "../../../../../../src/eslint-config/next/frontend/rules/form-control-has-label.js";

/**
 * Builds the one error the rule reports on an unlabelled form control.
 *
 * @param element - The control's element name.
 * @returns The expected errors.
 */
function unlabelled(element = "input"): RuleTester.TestCaseError[] {
  return [{ messageId: "unlabelled", data: { element } }];
}

const CASES: Parameters<RuleTester["run"]>[2] = {
  valid: [
    `const a = <input aria-label="Name" />;`,
    `const a = <input aria-labelledby="name-label" />;`,
    `const a = <label>Name <select /></label>;`,
    `const a = <label>Name <input type="hidden" /><input /></label>;`,
    `const a = <label htmlFor="n">Name <input id="n" /></label>;`,
    `function F() { return <><label htmlFor="n">Name</label><textarea id="n" /></>; }`,
    `const fieldId = "email"; const a = <><label htmlFor={fieldId}>Email</label><input id={fieldId} /></>;`,
    `const a = <input type="submit" />;`,
    `const a = <input type="hidden" />;`,
    `const a = <input {...props} />;`,
    `function Field({ id }) { return <><label htmlFor={id}>Name</label><input id={id} /></>; }`,
    "function F() { const id = useId(); return <><label htmlFor={`${id}-email`}>Email</label><input id={`${id}-email`} /></>; }",
    "const Marker = () => undefined; const a = <><label htmlFor={`${String(<Marker />)}-email`}>Email</label><input id={`${String(<Marker />)}-email`} /></>;",
    `function F(props) { return <><label htmlFor={props.id}>Name</label><input id={props.id} /></>; }`,
    `const a = <label>Name{flag ? <input /> : <textarea />}</label>;`,
    `function F() { return <>{[1].map(() => <label htmlFor="n">Name</label>)}{[1].map(() => <input id="n" />)}</>; }`,
    `function F(props) { return <>{[1].map(() => <label htmlFor={props.id}>Name</label>)}{[1].map(() => <input id={props.id} />)}</>; }`,
    `function F({ items }) { return items.map((item) => <><label htmlFor={item.id}>Name</label><input id={item.id} /></>); }`,
    `const F = () => <><label htmlFor="n">Name</label>{[1].map(() => <input id="n" />)}</>;`,
    `function Form({ rows }) { return <><label htmlFor="e">Email</label>{rows.map(function Row(row) { return <input id="e" />; })}</>; }`,
    `function F(props: { id: string }) {
  type Field = { id: string };
  const label = <label htmlFor={(props as Field).id}>Email</label>;
  return <>{label}{[0].map(() => {
    type Field = { id: string };
    return <input id={(props as Field).id} />;
  })}</>;
}`,
    `function F<T extends { id: string }>(props: T) { return <><label htmlFor={(props as T).id}>Email</label>{[0].map(<T,>() => <input id={(props as T).id} />)}</>; }`,
  ],
  invalid: [
    { code: `const a = <input />;`, errors: unlabelled() },
    { code: `const a = <input placeholder="Name" />;`, errors: unlabelled() },
    {
      code: `const a = <textarea placeholder="Notes" />;`,
      errors: unlabelled("textarea"),
    },
    { code: `const a = <select />;`, errors: unlabelled("select") },
    { code: `const a = <input aria-label={null} />;`, errors: unlabelled() },
    {
      code: `const a = <input aria-label={undefined} />;`,
      errors: unlabelled(),
    },
    { code: `const a = <input aria-label="" />;`, errors: unlabelled() },
    { code: "const a = <input aria-label={``} />;", errors: unlabelled() },
    { code: `const a = <input aria-label />;`, errors: unlabelled() },
    { code: `const a = <input type={kind} />;`, errors: unlabelled() },
    {
      code: `const a = <label htmlFor="other">Name <input id="name" /></label>;`,
      errors: unlabelled(),
    },
    {
      code: `const a = <label>Name <input /><input /></label>;`,
      errors: unlabelled(),
    },
    {
      code: `const a = <label>Name <button /><input /></label>;`,
      errors: unlabelled(),
    },
    {
      code: `function A() { return <label htmlFor="n">Name</label>; }
function B() { return <input id="n" />; }`,
      errors: unlabelled(),
    },
    {
      code: `function F() { return <><label htmlFor={dynamic}>Name</label><input id={dynamic} /></>; }`,
      errors: unlabelled(),
    },
    {
      code: `function A({ id }) { return <label htmlFor={id}>Name</label>; }
function B({ id }) { return <input id={id} />; }`,
      errors: unlabelled(),
    },
    {
      code: `function makeFields() {
  function Label() { return <label htmlFor="email">Email</label>; }
  function Input() { return <input id="email" />; }
  return Input;
}`,
      errors: unlabelled(),
    },
    {
      code: `function makeFields() {
  const Label = () => <label htmlFor="email">Email</label>;
  const Input = () => <input id="email" />;
  return Input;
}`,
      errors: unlabelled(),
    },
    {
      code: `function F() { return <>{[{ id: "labelled" }].map((item) => <label htmlFor={item.id}>Email</label>)}{[{ id: "unlabelled" }].map((item) => <input id={item.id} />)}</>; }`,
      errors: unlabelled(),
    },
    {
      code: `function F() { return <>{[{ id: "a" }].map((item) => <label htmlFor={\`\${item.id}-x\`}>Email</label>)}{[{ id: "b" }].map((item) => <input id={\`\${item.id}-x\`} />)}</>; }`,
      errors: unlabelled(),
    },
    {
      code: `function F() { return <>{[{ id: "a" }].map((item) => <label htmlFor={item?.id}>Email</label>)}{[{ id: "b" }].map((item) => <input id={item?.id} />)}</>; }`,
      errors: unlabelled(),
    },
  ],
};

it("requires a label, a matching label or an accessible name on form controls", () => {
  const tester = new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  });
  expect(() =>
    tester.run("form-control-has-label", formControlHasLabelRule, CASES),
  ).not.toThrow();
});
