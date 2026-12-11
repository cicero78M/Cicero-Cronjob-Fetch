import { jest, test, expect } from '@jest/globals';
import { collectInstagramComments } from '../src/utils/instagramCommentCollector.js';
import { normalizeCommentEvidence } from '../src/model/instaCommentModel.js';
const c=(id,name,extra={})=>({id,user:{username:name},...extra});
const page=(items,total,token=null)=>({data:{items,total},pagination_token:token});
const opts={delayMs:0};
test('real tokens advance, deduplicates IDs and normalizes accounts',async()=>{
 const api=jest.fn().mockResolvedValueOnce(page([c('1','@ALICE'),c('2','bob')],3,'REAL-TOKEN')).mockResolvedValueOnce(page([c('2','bob'),c('3','alice')],3));
 const r=await collectInstagramComments('post',api,opts);
 expect(api.mock.calls[1][0].token).toBe('REAL-TOKEN');expect(r.comments).toHaveLength(3);expect(r.status).toMatchObject({usernames:2,complete:true,mainExhausted:true});
});
test('follows reply pagination and includes comment-only usernames',async()=>{
 const api=jest.fn().mockResolvedValueOnce(page([c('1','alice',{child_comment_count:2})],3)).mockResolvedValueOnce(page([c('2','bob')],2,'REPLY-NEXT')).mockResolvedValueOnce(page([c('3','carol')],2));
 const r=await collectInstagramComments('post',api,opts);
 expect(api.mock.calls[1][0].parentId).toBe('1');expect(api.mock.calls[2][0].token).toBe('REPLY-NEXT');expect(r.status).toMatchObject({mainComments:1,replies:2,usernames:3,complete:true});
});
test('token exhaustion with count mismatch stays partial',async()=>{const r=await collectInstagramComments('p',async()=>page([c('1','alice')],100),opts);expect(r.status.complete).toBe(false);expect(r.status.mainExhausted).toBe(true);});
test('empty page with new token does not truncate pagination',async()=>{
 const api=jest.fn().mockResolvedValueOnce(page([],1,'NEXT')).mockResolvedValueOnce(page([c('1','alice')],1));
 expect((await collectInstagramComments('p',api,opts)).status.complete).toBe(true);
});
test('repeated cursor guarded without losing positive evidence',async()=>{const r=await collectInstagramComments('p',async()=>page([c('1','alice')],2,'SAME'),opts);expect(r.comments).toHaveLength(1);expect(r.status.complete).toBe(false);expect(r.status.errors).toContain('repeated_comment_token');});
test('HTTP failure retains fetched records and persists final state',async()=>{
 const api=jest.fn().mockResolvedValueOnce(page([c('1','alice')],2,'NEXT')).mockRejectedValueOnce(Error('HTTP429'));
 const save=jest.fn();const r=await collectInstagramComments('p',api,{...opts,onBatch:save});
 expect(r.comments).toHaveLength(1);expect(r.status.errors).toContain('HTTP429');expect(save.mock.calls.at(-1)[0]).toHaveLength(1);expect(r.status.complete).toBe(false);
});
test('missing reply records prevent complete status even if global total is met',async()=>{
 const api=jest.fn().mockResolvedValueOnce(page([c('1','alice',{child_comment_count:2})],1)).mockResolvedValueOnce(page([],2));
 expect((await collectInstagramComments('p',api,opts)).status.complete).toBe(false);
});
test('safety page limit recorded as partial',async()=>{const r=await collectInstagramComments('p',async()=>page([c('1','a')],2,'NEXT'),{...opts,maxPages:1});expect(r.status.errors).toContain('comment_page_safety_limit');});
test('evidence excludes missing usernames and deduplicates comment IDs',()=>{expect(normalizeCommentEvidence('p',[c('1','@ALICE'),c('1','alice'),{id:'2'}])).toMatchObject([{comment_id:'1',shortcode:'p',username:'alice'}]);});
