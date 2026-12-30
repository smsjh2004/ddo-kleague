// This app's own lint rules. When the same mistake is corrected twice, it
// becomes a rule here instead of a sentence in a document.
module.exports = {
  rules: {
    'explained-disable': {
      meta: { type: 'problem', schema: [], messages: { why: 'Say why the rule does not apply: "eslint-disable-next-line <rule> -- <reason>". If there is no reason, fix the code instead.' } },
      create: (context) => ({
        Program() {
          context.sourceCode.getAllComments().forEach((comment) => {
            const text = comment.value.trim();
            if (/^eslint-disable/.test(text) && !/^eslint-disable\S*\s+[^\s-].*\s--\s+\S/.test(text)) context.report({ loc: comment.loc, messageId: 'why' });
          });
        },
      }),
    },
    'no-safe-area-view-in-modal': {
      meta: { type: 'problem', schema: [], messages: { hook: 'Pad with useSafeAreaInsets instead: on iOS SafeAreaView gives no padding inside a Modal, so the header and its Back button sat under the clock where no tap reaches.' } },
      create: (context) => ({
        "JSXElement[openingElement.name.name='Modal'] JSXOpeningElement[name.name='SafeAreaView']"(node) {
          context.report({ node, messageId: 'hook' });
        },
      }),
    },
    'use-record-of': {
      meta: { type: 'problem', schema: [], messages: { count: 'Count results with recordOf(logs, myTeam) from utils/achievements. Counting by hand divided by watched games too, which made win rates wrong.' } },
      create: (context) => ({
        "CallExpression[callee.property.name='filter'] BinaryExpression > CallExpression.left[callee.name='calculateOutcome']"(node) {
          if (['승', '무', '패'].includes(node.parent.right.value)) context.report({ node, messageId: 'count' });
        },
      }),
    },
  },
};
