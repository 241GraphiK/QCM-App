const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const modules = [
  "questions_module1.json",
  "questions_module2.json",
  "questions_module3.json"
];

for (const moduleName of modules) {
  test(`public ${moduleName} contains questions but no answer key`, () => {
    const questions = require(path.join(__dirname, "..", "..", moduleName));
    assert.equal(questions.length, 40);

    for (const [index, question] of questions.entries()) {
      assert.equal(typeof question.question, "string", `question ${index + 1}`);
      assert.equal(question.options.length, 4, `options ${index + 1}`);
      assert.ok(question.options.every(option => typeof option === "string"));
      assert.equal(new Set(question.options).size, 4, `duplicate option ${index + 1}`);
      assert.equal(Object.hasOwn(question, "answer"), false, `answer field ${index + 1}`);
    }
  });
}
