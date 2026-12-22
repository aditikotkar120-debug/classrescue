const NAMES=['Patil','Kulkarni','Joshi','Deshmukh','301','302','303','Lab 1','Lab 2'];
const SYSTEM=`Role: You are the message reader of ClassRescue, a college timetable app.
Context: Today's classes run from 10:00 to 13:00. Hours use the 24-hour clock. Valid names: ${NAMES.join(', ')}.
Task: Find which teacher or room is unavailable, and from which hour.
Constraints: Never guess. "after 11" or "post 11" means from 11. "today" means from 10. If the name or time is missing or unclear, ask one short friendly question. Use only valid names.
Output format: Only JSON, either {"disruptions":[{"name":"Patil","from":11,"to":24}]} or {"question":"..."}.`;

exports.handler=async event=>{
  const reply=(code,body)=>({statusCode:code,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  try{
    const {message}=JSON.parse(event.body);
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{
      method:'POST',
      headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
      body:JSON.stringify({
        systemInstruction:{parts:[{text:SYSTEM}]},
        contents:[{role:'user',parts:[{text:String(message).slice(0,300)}]}],
        generationConfig:{responseMimeType:'application/json'}
      })
    });
    if(!r.ok)throw new Error('Gemini error '+r.status);
    const text=(await r.json()).candidates[0].content.parts[0].text;
    const data=JSON.parse(text.slice(text.indexOf('{'),text.lastIndexOf('}')+1));
    if(data.question)return reply(200,{question:data.question});
    const found=(data.disruptions||[]).filter(d=>NAMES.includes(d.name)&&Number.isFinite(d.from))
      .map(d=>({name:d.name,from:d.from,to:d.to||24}));
    return reply(200,found.length?{disruptions:found}:{question:'Who or which room is unavailable, and from what time?'});
  }catch(e){
    console.error(e.message);
    return reply(500,{error:'The AI could not read that. Please try again.'});
  }
};
