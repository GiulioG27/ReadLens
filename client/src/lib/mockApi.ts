const delay = () => new Promise((r) => setTimeout(r, 400));

export async function mockApiPost(path: string, _body: unknown): Promise<unknown> {
  await delay();

  switch (path) {
    case "/api/classify":
      return {
        category: "vocabulary",
        rankedCategories: [
          { category: "vocabulary", score: 0.85 },
          { category: "idiomatic_expression", score: 0.1 },
          { category: "confusing_passage", score: 0.05 },
        ],
        prompts: {
          it: {
            vocabulary: [
              { id: "v1", label: "Qual è il significato preciso in questo contesto?" },
              { id: "v2", label: "Puoi darmi esempi d'uso simili?" },
              { id: "v3", label: "Qual è la sua etimologia?" },
            ],
            idiomatic_expression: [
              { id: "i1", label: "Cosa significa esattamente questa espressione?" },
            ],
            verbal_phrasal_form: [
              { id: "p1", label: "Come si coniuga questa forma verbale?" },
            ],
            cultural_reference: [
              { id: "cr1", label: "Qual è il riferimento culturale qui?" },
            ],
            confusing_passage: [
              { id: "c1", label: "Puoi riformulare questo passaggio?" },
            ],
          },
          en: {
            vocabulary: [
              { id: "v1", label: "What is the precise meaning in this context?" },
              { id: "v2", label: "Can you give me similar usage examples?" },
              { id: "v3", label: "What is its etymology?" },
            ],
            idiomatic_expression: [
              { id: "i1", label: "What does this expression exactly mean?" },
            ],
            verbal_phrasal_form: [
              { id: "p1", label: "How is this verbal form conjugated?" },
            ],
            cultural_reference: [
              { id: "cr1", label: "What is the cultural reference here?" },
            ],
            confusing_passage: [
              { id: "c1", label: "Can you rephrase this passage?" },
            ],
          },
        },
      };

    case "/api/minimal":
      return { it: "parola di esempio — mock traduzione", en: "mock synonym" };

    case "/api/respond":
      return {
        conversationId: "mock-conv-1",
        text: "**Mock response:** This is a simulated explanation for the selected text.\n\nIt can span multiple paragraphs to test the panel layout and scrolling behaviour. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.\n\n- Point one about the word\n- Point two with more detail\n- A third point for good measure",
        followUpPrompts: {
          it: ["Puoi fare un altro esempio?", "Come si usa in un contesto formale?"],
          en: ["Can you give another example?", "How is it used in a formal context?"],
        },
      };

    case "/api/exercise":
      return {
        conversationId: "mock-exercise-1",
        incipit:
          "**Mock exercise:** Try to use the selected word in a sentence that describes your daily routine. Make sure to use it in the correct grammatical form and context.",
      };

    case "/api/feedback":
      return {
        feedback:
          "**Mock feedback:** Good attempt! Here are a few things to consider:\n\n1. The grammatical form is correct.\n2. The context fits well, though you could make it more specific.\n3. Try varying the sentence structure next time for more natural flow.",
      };

    case "/api/practice-prompts":
      return {
        prompts: {
          it: [
            { label: "Usa la parola in una frase sulla tua routine quotidiana" },
            { label: "Scrivi un breve dialogo che includa questa parola" },
            { label: "Descrivi un ricordo personale usando questa parola" },
          ],
          en: [
            { label: "Use the word in a sentence about your daily routine" },
            { label: "Write a short dialogue that includes this word" },
            { label: "Describe a personal memory using this word" },
          ],
        },
      };

    default:
      throw new Error(`Mock: unknown path ${path}`);
  }
}
