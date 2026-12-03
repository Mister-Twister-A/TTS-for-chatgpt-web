#!/usr/bin/env python3
import os,re,queue,shutil,subprocess,sys,threading
from pathlib import Path
from fastapi import FastAPI,HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel,Field
from gradio_client import Client
import uvicorn

SPACE=os.getenv("TTS_SPACE","Mister-Twister1/TTSvoice")
TOKEN=os.getenv("HF_TOKEN")
LANG=os.getenv("TTS_LANG","English")
STYLE=os.getenv("TTS_STYLE","Young anime girl voice, high-pitched, sharp tsundere tone, annoyed and defensive.")
LIMIT=max(120,int(os.getenv("TTS_MAX_CHARS","350")))
texts,audios=queue.Queue(),queue.Queue()
app=FastAPI(title="Web TTS API")
app.add_middleware(CORSMiddleware,allow_origins=["*"],allow_methods=["GET","POST"],allow_headers=["*"])

class Request(BaseModel):
 text:str=Field(min_length=1,max_length=30000)

def split(text):
 text=re.sub(r"```.*?```"," ",text,flags=re.S)
 text=re.sub(r"`([^`]*)`",r"\1",text)
 text=re.sub(r"https?://\S+"," ",text)
 text=re.sub(r"[*_#>~|{}\[\]]+"," ",text)
 text=re.sub(r"\s+"," ",text).strip()
 chunks=[]; cur=""
 for sentence in re.split(r"(?<=[.!?…])\s+",text):
  while len(sentence)>LIMIT:
   cut=sentence.rfind(" ",0,LIMIT)
   if cut<LIMIT//2: cut=LIMIT
   piece,sentence=sentence[:cut].strip(),sentence[cut:].strip()
   if cur: chunks.append(cur);cur=""
   if piece: chunks.append(piece)
  candidate=(cur+" "+sentence).strip()
  if cur and len(candidate)>LIMIT: chunks.append(cur);cur=sentence
  else: cur=candidate
 if cur:chunks.append(cur)
 return chunks

def client():
 if not TOKEN:return Client(SPACE)
 try:return Client(SPACE,token=TOKEN)
 except TypeError:return Client(SPACE,hf_token=TOKEN)

def worker():
 c=None
 while True:
  t=texts.get()
  try:
   if c is None:c=client()
   r=c.predict(t,LANG,STYLE,api_name="/tts")
   if isinstance(r,(tuple,list)):r=r[0]
   if isinstance(r,dict):r=r.get("path") or r.get("value")
   if not r:raise RuntimeError("TTS returned no audio")
   audios.put(str(r))
  except Exception as e:
   c=None;print("[tts]",repr(e),file=sys.stderr,flush=True)
  finally:texts.task_done()

def player():
 cmd=(["paplay"] if shutil.which("paplay") else
      ["ffplay","-nodisp","-autoexit","-loglevel","error"] if shutil.which("ffplay") else
      ["aplay","-q"] if shutil.which("aplay") else None)
 if not cmd:print("Install pipewire-pulse, ffmpeg, or alsa-utils for playback.",file=sys.stderr)
 while True:
  p=audios.get()
  try:
   if cmd:subprocess.run(cmd+[p],check=False)
  except Exception as e:print("[player]",repr(e),file=sys.stderr)
  finally:
   try:Path(p).unlink(missing_ok=True)
   except OSError:pass
   audios.task_done()

@app.get("/health")
def health():return {"ok":True}
@app.get("/status")
def status():return {"ok":True,"text_queue":texts.qsize(),"audio_queue":audios.qsize()}
@app.post("/speak")
def speak(req:Request):
 parts=split(req.text)
 if not parts:raise HTTPException(400,"No speakable text")
 for p in parts:texts.put(p)
 return {"ok":True,"message":f"Queued {len(parts)} chunk(s)","chunks":len(parts)}

if __name__=="__main__":
 threading.Thread(target=worker,daemon=True).start()
 threading.Thread(target=player,daemon=True).start()
 uvicorn.run(app,host="127.0.0.1",port=8765,log_level="warning")
