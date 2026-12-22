type Method="confirm"|"photo"|"video"|"text"|"checkin";
type Phase="before"|"during"|"after";
const prompts:Record<string,string[]>={
  Solo:["Plan your arrival route","Pack your essentials","Photograph your event outfit","Capture the entrance","Find your favourite sound","Photograph the lighting","Record a short atmosphere video","Write your favourite lyric-free impression","Choose your highlight","Write a note to your future self"],
  Friends:["Agree on a meeting point","Make a group packing list","Take a group entrance picture","Recreate an album cover together","Record a funny group video","Share your favourite dance move","Take a candid group photo with consent","Find a favourite shared spot","Choose a group highlight","Record a message to your future selves"],
  Social:["Share a welcome message with your group","Plan a friendly introduction","Meet someone new with their consent","Find someone attending for the first time","Ask a friend about their favourite set","Share a recommendation with the group","Check in at a meeting point","Thank an event volunteer","Write about a new connection","Share a lesson from the event"],
  Fun:["Pick a playful group pose","Choose a theme for your group","Make a short slow-motion video","Recreate a movie poster pose","Find something in your favourite colour","Capture a funny dance move","Make a ten-second group countdown","Photograph an unexpected detail","Vote on your group moment","Name your event adventure"],
  Memory:["Write what you hope to remember","Plan a photo you want to take","Capture your favourite performance","Photograph the venue atmosphere","Record a short personal reaction","Capture a favourite detail","Take a picture of your group with consent","Record a message to your future self","Write your event highlight","Choose a photo for your recap"]
};
export function makeChallenges(){
  return Object.entries(prompts).flatMap(([category,items],categoryIndex)=>items.map((prompt,i)=>{
    const method:Method=prompt.toLowerCase().includes("video")||prompt.toLowerCase().includes("record")?"video":
      /photo|picture|photograph|capture|poster|cover/.test(prompt.toLowerCase())?"photo":
      prompt.toLowerCase().includes("check in")?"checkin":/write|message|name|note|lesson|impression/.test(prompt.toLowerCase())?"text":"confirm";
    const phase:Phase=i<2?"before":i>=8?"after":"during";
    return {number:categoryIndex*10+i+1,category,prompt,method,phase};
  }));
}
