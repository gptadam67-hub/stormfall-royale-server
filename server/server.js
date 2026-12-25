const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const crypto = require('crypto');
const app = express();
app.use(cors()); app.use(express.json());
app.get('/', (_req,res)=>res.json({name:'Stormfall Royale Multiplayer',status:'online',socketio:'/socket.io/'}));
app.get('/health', (_req,res)=>res.json({ok:true,players:io.engine.clientsCount,rooms:rooms.size}));
const server=http.createServer(app);
const io=new Server(server,{cors:{origin:'*',methods:['GET','POST']}, transports:['websocket','polling'], pingInterval:25000,pingTimeout:20000});
const rooms=new Map(), profiles=new Map(), socketRoom=new Map();
const MAX=100, MIN=1; let queue=[];
const id=()=>crypto.randomBytes(5).toString('hex');
function profileOf(s){return profiles.get(s.id)||{username:'Player',skin:'vanguard',playerId:s.id};}
function players(room){return [...room.players.values()].map(p=>({id:p.socketId,username:p.username,skin:p.skin||'vanguard',x:p.x||0,y:p.y||12.3,z:p.z||0,yaw:p.yaw||0,pitch:p.pitch||0,anim:p.anim||'idle',phase:p.phase||'bus',alive:p.alive!==false,hp:p.hp??100,shield:p.shield??0,kills:p.kills||0,activeItem:p.activeItem||null,activeRarity:'common'}));}
function emitLobby(room){io.to(room.id).emit('lobby_update',{playerCount:room.players.size,maxPlayers:MAX,minPlayers:MIN,state:room.state,countdown:room.countdown??null});}
function startRoom(room){if(room.state!=='countdown')return; room.state='bus'; room.storm={x:0,z:0,radius:260,phase:0,remaining:180}; const loot=[]; const supplyDrops=[]; io.to(room.id).emit('match_started',{storm:room.storm,loot,supplyDrops}); emitLobby(room);}
function addToRoom(socket, data={}){
 let room=[...rooms.values()].find(r=>r.state==='countdown'&&r.players.size<MAX);
 if(!room){room={id:id(),players:new Map(),state:'countdown',countdown:12,storm:{x:0,z:0,radius:260,phase:0,remaining:180},builds:[]};rooms.set(room.id,room);}
 const prof=profileOf(socket); const p={socketId:socket.id,username:String(data.username||prof.username||'Player').slice(0,20),skin:data.skin||prof.skin||'vanguard',x:0,y:12.3,z:0,yaw:0,phase:'bus',alive:true,hp:100,shield:0,kills:0,damageDealt:0,inventory:[null,null,null,null,null],activeSlot:-1,materials:120};
 room.players.set(socket.id,p); socket.join(room.id); socketRoom.set(socket.id,room.id);
 socket.emit('match_joined',{roomId:room.id,selfId:socket.id,state:room.state,storm:room.storm,builds:room.builds,loot:[],supplyDrops:[]}); emitLobby(room);
 if(!room.timer){room.timer=setInterval(()=>{if(room.state!=='countdown'){clearInterval(room.timer);return;}room.countdown--;emitLobby(room);if(room.countdown<=0){clearInterval(room.timer);startRoom(room);}},1000);}
}
function leave(socket){const rid=socketRoom.get(socket.id);if(!rid)return;const room=rooms.get(rid);socket.leave(rid);socketRoom.delete(socket.id);if(room){room.players.delete(socket.id);io.to(rid).emit('snapshot',{state:room.state,aliveCount:room.players.size,players:players(room),storm:room.storm,supplyDrops:[]});if(!room.players.size){clearInterval(room.timer);rooms.delete(rid);}else emitLobby(room);}socket.emit('match_left',{});}
function roomFor(s){return rooms.get(socketRoom.get(s.id));}
io.on('connection',socket=>{
 socket.emit('online_stats',{online:io.engine.clientsCount});
 socket.on('register_profile',data=>{profiles.set(socket.id,{...data,username:String(data.username||'Player').slice(0,20)});socket.emit('profile_registered',{onlineFriends:[],leaderboard:[],history:[]});});
 socket.on('get_social_data',()=>socket.emit('social_data',{onlineFriends:[],leaderboard:[],history:[]}));
 socket.on('find_match',data=>{if(socketRoom.has(socket.id))return;queue=queue.filter(x=>x!==socket.id);addToRoom(socket,data||{});});
 socket.on('reconnect_match',({roomId})=>{const room=rooms.get(roomId);if(room){socket.join(roomId);socketRoom.set(socket.id,roomId);socket.emit('match_reconnected',{roomId,selfId:socket.id,state:room.state,storm:room.storm,builds:room.builds,loot:[],supplyDrops:[]});}});
 socket.on('leave_match',()=>leave(socket));
 socket.on('player_move',data=>{const r=roomFor(socket);if(!r)return;const p=r.players.get(socket.id);if(!p)return;for(const k of ['x','y','z','yaw','pitch'])if(Number.isFinite(Number(data?.[k])))p[k]=Math.max(-1000,Math.min(1000,Number(data[k])));for(const k of ['anim','phase','emote'])if(typeof data?.[k]==='string')p[k]=data[k].slice(0,24);for(const k of ['crouching','sprinting','sliding','swimming'])if(typeof data?.[k]==='boolean')p[k]=data[k];});
 socket.on('jump_bus',()=>{const r=roomFor(socket);const p=r?.players.get(socket.id);if(p)p.phase='skydiving';});
 socket.on('switch_slot',n=>{const p=roomFor(socket)?.players.get(socket.id);if(p)p.activeSlot=Number(n)||0;});
 socket.on('emote',emote=>{const r=roomFor(socket);if(r)socket.to(r.id).emit('player_emote',{playerId:socket.id,emote:String(emote).slice(0,30)});});
 socket.on('fire_weapon',data=>{const r=roomFor(socket);if(!r)return;const origin={x:Number(data.ox)||0,y:Number(data.oy)||0,z:Number(data.oz)||0};const dir={x:Number(data.dx)||0,y:Number(data.dy)||0,z:Number(data.dz)||-1};io.to(r.id).emit('shot_fired',{shooterId:socket.id,origin,dir,hits:[],buildHits:[]});});
 socket.on('build_place',data=>{const r=roomFor(socket);if(!r)return;const piece={...data,id:id(),ownerId:socket.id,hp:150};r.builds.push(piece);io.to(r.id).emit('build_placed',piece);});
 socket.on('voice_signal',({targetId,signal})=>{const target=io.sockets.sockets.get(targetId);if(target)target.emit('voice_signal',{fromId:socket.id,signal});});
 socket.on('invite_to_party',()=>socket.emit('action_error',{reason:'Party invitations are not enabled in this starter server.'}));
 socket.on('disconnect',()=>{leave(socket);profiles.delete(socket.id);});
});
setInterval(()=>{for(const r of rooms.values()){if(r.state==='bus'||r.state==='match')io.to(r.id).emit('snapshot',{state:r.state,aliveCount:r.players.size,players:players(r),storm:r.storm,supplyDrops:[],busPos:{x:0,y:12.3,z:0}});}},50);
const PORT=process.env.PORT||3000;server.listen(PORT,'0.0.0.0',()=>console.log(`Stormfall server listening on ${PORT}`));
