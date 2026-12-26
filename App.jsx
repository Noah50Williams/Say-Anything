import React, { useEffect, useMemo, useState } from "react";
import { Copy, Crown, Plus, Users, Vote, Trophy, ArrowLeft, Check } from "lucide-react";
import { isConfigured, supabase } from "./supabase";
import { getThreeQuestions } from "./questions";

const uid = () => {
  const key = "say-anything-player-id";
  let id = localStorage.getItem(key);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(key, id); }
  return id;
};
const playerId = uid();
const makeCode = () => Math.random().toString(36).slice(2, 6).toUpperCase();
const blankGame = (code, host, name) => ({
  code, host_id: playerId, round: 0, phase: "lobby",
  players: [{ id: playerId, name, score: 0, connected: true }],
  judge_id: null, used_questions: [], question_choices: [], question: null,
  answers: [], votes: {}, selected_answer_id: null, last_round_result: null,
  updated_at: new Date().toISOString()
});

export default function App() {
  const [screen, setScreen] = useState("home");
  const [name, setName] = useState(localStorage.getItem("say-anything-name") || "");
  const [codeInput, setCodeInput] = useState("");
  const [game, setGame] = useState(null);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState("");
  const [selectedQuestion, setSelectedQuestion] = useState("");
  const [myTokens, setMyTokens] = useState([]);
  const [busy, setBusy] = useState(false);

  const me = game?.players?.find(p => p.id === playerId);
  const isHost = game?.host_id === playerId;
  const isJudge = game?.judge_id === playerId;
  const answers = game?.answers || [];
  const players = game?.players || [];

  useEffect(() => {
    if (!game?.code || !supabase) return;
    const channel = supabase.channel(`game-${game.code}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "games", filter: `code=eq.${game.code}` },
        payload => { if (payload.new?.state) setGame(payload.new.state); })
      .subscribe();
    const load = async () => {
      const { data } = await supabase.from("games").select("state").eq("code", game.code).maybeSingle();
      if (data?.state) setGame(data.state);
    };
    load();
    return () => { supabase.removeChannel(channel); };
  }, [game?.code]);

  const updateGame = async (next) => {
    if (!supabase) { setError("Connect Supabase first. See the README setup steps."); return; }
    setBusy(true);
    const state = { ...next, updated_at: new Date().toISOString() };
    const { error: e } = await supabase.from("games").update({ state }).eq("code", game.code);
    setBusy(false);
    if (e) setError(e.message);
    else setGame(state);
  };

  const createGame = async () => {
    if (!name.trim()) return setError("Enter your name first.");
    if (!supabase) return setError("Add your Supabase settings to the .env file first.");
    setBusy(true); setError("");
    localStorage.setItem("say-anything-name", name.trim());
    const code = makeCode();
    const state = blankGame(code, playerId, name.trim());
    const { error: e } = await supabase.from("games").insert({ code, state });
    setBusy(false);
    if (e) return setError(e.message);
    setGame(state); setScreen("game");
  };

  const joinGame = async () => {
    if (!name.trim() || !codeInput.trim()) return setError("Enter your name and room code.");
    if (!supabase) return setError("Add your Supabase settings to the .env file first.");
    setBusy(true); setError("");
    const code = codeInput.trim().toUpperCase();
    const { data, error: e } = await supabase.from("games").select("state").eq("code", code).maybeSingle();
    if (e || !data?.state) { setBusy(false); return setError("Room not found. Check the code and try again."); }
    const state = data.state;
    if (state.players.length >= 8) { setBusy(false); return setError("This room is full (8 players maximum)."); }
    if (state.players.some(p => p.id === playerId)) { setGame(state); setScreen("game"); setBusy(false); return; }
    state.players.push({ id: playerId, name: name.trim(), score: 0, connected: true });
    const { error: saveError } = await supabase.from("games").update({ state }).eq("code", code);
    setBusy(false);
    if (saveError) return setError(saveError.message);
    localStorage.setItem("say-anything-name", name.trim());
    setGame(state); setScreen("game");
  };

  const startRound = async () => {
    if (!isHost || players.length < 3) return;
    const nextJudge = players[(game.round) % players.length];
    const choices = getThreeQuestions(game.used_questions || []);
    await updateGame({ ...game, round: game.round + 1, phase: "choose_question",
      judge_id: nextJudge.id, question_choices: choices, question: null,
      answers: [], votes: {}, judge_pick_id: null, selected_answer_id: null, last_round_result: null });
  };

  const chooseQuestion = async () => {
    if (!isJudge || !selectedQuestion) return;
    await updateGame({ ...game, question: selectedQuestion,
      used_questions: [...(game.used_questions || []), selectedQuestion],
      phase: "answering" });
    setSelectedQuestion("");
  };

  const submitAnswer = async () => {
    if (!answer.trim()) return;
    const next = [...answers.filter(a => a.player_id !== playerId),
      { id: crypto.randomUUID(), player_id: playerId, player_name: me.name, text: answer.trim() }];
    await updateGame({ ...game, answers: next });
    setAnswer("");
  };

  const castToken = async (answerId) => {
    const current = [...(game.votes?.[playerId] || [])];
    if (current.includes(answerId)) {
      const next = current.filter(x => x !== answerId);
      await updateGame({ ...game, votes: { ...game.votes, [playerId]: next } });
      return;
    }
    if (current.length >= 2) return setError("You only have two voting tokens.");
    current.push(answerId);
    await updateGame({ ...game, votes: { ...game.votes, [playerId]: current } });
  };

  const finishVoting = async () => {
    if (!isJudge) return;
    const tally = {};
    Object.values(game.votes || {}).flat().forEach(id => tally[id] = (tally[id] || 0) + 1);
    const winnerId = Object.entries(tally).sort((a,b) => b[1]-a[1])[0]?.[0];
    if (!winnerId) return setError("At least one voting token must be placed before the judge chooses.");
    const winner = answers.find(a => a.id === winnerId);
    const scores = players.map(p => {
      let add = 0;
      if (p.id === winner?.player_id) add += 1;
      add += (game.votes?.[p.id] || []).filter(id => id === winnerId).length;
      if (p.id === game.judge_id) add += Math.min(3, tally[winnerId] || 0);
      return { ...p, score: p.score + add };
    });
    await updateGame({ ...game, players: scores, selected_answer_id: winnerId,
      phase: "results", selected_answer_id: winnerId, last_round_result: { winner_id: winnerId, winner_name: winner?.player_name, winning_answer: winner?.text, token_count: tally[winnerId] || 0 } });
  };

  const copyCode = async () => { await navigator.clipboard?.writeText(game.code); setError("Room code copied."); };
  const mySubmitted = answers.some(a => a.player_id === playerId);
  const myVoteCount = (game?.votes?.[playerId] || []).length;

  if (screen === "home") return <main className="shell">
    <div className="brand-mark">SA</div>
    <p className="eyebrow">THE PARTY GAME</p>
    <h1>Say <span>Anything!</span></h1>
    <p className="subhead">Think fast. Be funny. Hope your friends agree.</p>
    <section className="panel">
      <label>Your name</label>
      <input value={name} onChange={e => setName(e.target.value)} maxLength="18" placeholder="Enter your name" />
      <button className="primary" disabled={busy} onClick={createGame}><Plus size={18}/> Create a game</button>
      <div className="or">OR JOIN A ROOM</div>
      <input value={codeInput} onChange={e => setCodeInput(e.target.value.toUpperCase())} maxLength="4" placeholder="4-LETTER CODE" className="code-input"/>
      <button className="secondary" disabled={busy} onClick={joinGame}>Join game</button>
    </section>
    <p className="footnote">3–8 players · Free to play · No app required</p>
    {!isConfigured && <p className="notice">Supabase setup is needed before rooms can be created.</p>}
    {error && <p className="error">{error}</p>}
  </main>;

  if (!game) return null;

  return <main className="shell game-shell">
    <header className="topbar"><button className="icon-button" onClick={() => {setGame(null);setScreen("home");}}><ArrowLeft/></button><div><p className="eyebrow">ROOM CODE</p><strong>{game.code}</strong></div><button className="icon-button" onClick={copyCode}><Copy/></button></header>
    <div className="round-label">ROUND {game.round || "LOBBY"}</div>
    <h1 className="game-title">{game.phase === "lobby" ? "The room is open." : game.phase === "choose_question" ? "Pick the prompt." : game.question}</h1>
    <section className="panel">
      {game.phase === "lobby" && <>
        <div className="section-heading"><Users/> Players ({players.length}/8)</div>
        {players.map((p,i)=><div className="player-row" key={p.id}><span>{p.name}{p.id===game.host_id?" · HOST":""}</span>{i===0&&<Crown size={16}/>}</div>)}
        {players.length < 3 && <p className="muted">Need at least 3 players to start.</p>}
        {isHost && <button className="primary" disabled={players.length<3||busy} onClick={startRound}>Start first round</button>}
      </>}
      {game.phase === "choose_question" && <>
        <p className="muted">{isJudge ? "You're the judge. Choose one of these three prompts." : "The judge is choosing this round's prompt."}</p>
        {isJudge && game.question_choices.map(q=><button key={q} className={`choice ${selectedQuestion===q?"selected":""}`} onClick={()=>setSelectedQuestion(q)}>{q}</button>)}
        {isJudge && <button className="primary" disabled={!selectedQuestion||busy} onClick={chooseQuestion}>Use this question</button>}
      </>}
      {game.phase === "answering" && <>
        <div className="section-heading">Write your answer</div>
        <p className="muted">{isJudge ? "You're judging this round. Wait for everyone else to answer." : "Answers are hidden until everyone has submitted."}</p>
        {!isJudge && !mySubmitted && <><textarea value={answer} onChange={e=>setAnswer(e.target.value)} maxLength="120" placeholder="Your funniest answer..." /><button className="primary" disabled={!answer.trim()||busy} onClick={submitAnswer}>Submit answer</button></>}
        <p className="muted">{answers.length} of {players.length-1} answers submitted.</p>
        {isHost && answers.length === players.length-1 && <button className="secondary" onClick={()=>updateGame({...game,phase:"voting"})}>Reveal answers & vote</button>}
      </>}
      {game.phase === "voting" && <>
        <div className="section-heading"><Vote/> Place your two tokens</div>
        <p className="muted">{isJudge ? "Secretly choose your favorite answer. Everyone else is trying to predict your pick." : "Choose the answer you think the judge will select. You may put both tokens on one answer or split them."}</p>
        {!isJudge && <p className="token-count">{2-myVoteCount} tokens remaining</p>}
        {answers.map(a=><button key={a.id} className={`answer-card ${(game.votes?.[playerId]||[]).includes(a.id)||game.judge_pick_id===a.id?"selected":""}`} onClick={()=>isJudge ? updateGame({...game,judge_pick_id:a.id}) : castToken(a.id)}><span>{a.text}</span><small>{isJudge ? (game.judge_pick_id===a.id ? "YOUR SECRET PICK" : "JUDGE: SELECT FAVORITE") : ((game.votes?.[playerId]||[]).filter(x=>x===a.id).length ? "YOUR TOKEN" : "TAP TO PLACE TOKEN")}</small></button>)}
        {isJudge && <button className="primary" disabled={busy||!game.judge_pick_id} onClick={finishVoting}>Lock in my pick & reveal results</button>}
      </>}
      {game.phase === "results" && <>
        <div className="winner"><Trophy size={30}/><p className="eyebrow">JUDGE'S PICK</p><h2>{game.last_round_result?.winning_answer}</h2><p>Submitted by {game.last_round_result?.winner_name}</p></div>
        <div className="section-heading">Leaderboard</div>
        {[...players].sort((a,b)=>b.score-a.score).map((p,i)=><div className="player-row" key={p.id}><span>{i+1}. {p.name}</span><strong>{p.score}</strong></div>)}
        {isHost && <button className="primary" onClick={startRound}>Next round</button>}
      </>}
    </section>
    {error && <p className="error">{error}</p>}
    <p className="footnote">Playing as {me?.name || name}</p>
  </main>;
}