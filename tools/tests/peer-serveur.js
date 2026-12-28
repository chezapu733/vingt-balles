const express=require('express'),http=require('http'),{ExpressPeerServer}=require('peer');
const app=express(),server=http.createServer(app);app.use('/',ExpressPeerServer(server,{path:'/'}));server.listen(9000,'127.0.0.1',()=>console.log('ok'));
