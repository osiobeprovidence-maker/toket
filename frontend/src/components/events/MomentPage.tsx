import { useQuery } from 'convex/react';
import { eventRef, PrivateMedia } from './EventExperience';

export function MomentPage({eventId,postId}:{eventId:string;postId:string}) {
  const posts=useQuery(eventRef('eventExperience:feed'),{eventId});
  const post=posts?.find((p:any)=>p._id===postId);
  return <main className="min-h-screen bg-[#14171e] text-white p-6">
    <div className="max-w-xl mx-auto space-y-4">
      <a href="/" className="underline">Back to Tocket</a>
      {!posts ? <p>Sign in to your event account to view this moment.</p> : !post ? <p>Moment unavailable.</p> :
        <article className="space-y-3"><h1 className="text-xl font-bold">{post.author}</h1>
        {post.hasMedia && <PrivateMedia id={post.storageId}/>}<p>{post.caption}</p></article>}
    </div>
  </main>;
}
