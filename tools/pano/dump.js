const fs=require('fs');global.G={};eval(fs.readFileSync(process.argv[2],'utf8'));
fs.writeFileSync(process.argv[3],JSON.stringify(G.CARTE));
