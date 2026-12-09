export default function AppointmentAnswers({ answers }) {
    const rows = Array.isArray(answers)
        ? answers.map((item) => ({ question: item.question, answer: item.answer }))
        : answers && typeof answers === "object"
          ? Object.entries(answers).map(([question, answer]) => ({ question, answer }))
          : [];
    if (!rows.length) return null;
    return <section className="appointment-answers" aria-label="Appointment form answers">
        <h5>Form answers</h5>
        <dl>{rows.map(({ question, answer }, index) => <div key={`${question}-${index}`}>
            <dt>{question || `Question ${index + 1}`}</dt>
            <dd>{String(answer ?? "")}</dd>
        </div>)}</dl>
    </section>;
}
