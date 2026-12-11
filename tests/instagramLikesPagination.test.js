import {jest, beforeEach, test, expect} from '@jest/globals';
const request=jest.fn();
jest.unstable_mockModule('node-fetch',()=>({default:request}));
jest.unstable_mockModule('../src/config/env.js',()=>({env:{RAPIDAPI_KEY:'test',DEBUG_FETCH_INSTAGRAM:false}}));
jest.unstable_mockModule('../src/utils/httpTimeout.js',()=>({withFetchTimeout:x=>x,withAxiosTimeout:x=>x}));
const {fetchAllInstagramLikes}=await import('../src/service/instaRapidService.js');
const page=d=>({ok:true,json:async()=>d});
beforeEach(()=>request.mockReset());
test('follows top-level pagination token and deduplicates',async()=>{
 request.mockResolvedValueOnce(page({pagination_token:'page2',data:{items:[{username:'A'}],total:2}})).mockResolvedValueOnce(page({data:{items:[{username:'a'},{username:'B'}],total:2}}));
 const result=await fetchAllInstagramLikes('code');
 expect(request.mock.calls[1][0]).toContain('pagination_token=page2');
 expect([...result]).toEqual(['a','b']);expect(result.fetchStatus.complete).toBe(true);
});
test('does not certify truncated no-cursor response complete',async()=>{
 request.mockResolvedValue(page({data:{items:[{username:'a'}],total:900}}));
 const result=await fetchAllInstagramLikes('code');expect(result.fetchStatus).toMatchObject({complete:false,total:900,fetched:1,pages:1});
});
test('stops repeated cursors',async()=>{
 request.mockResolvedValue(page({data:{items:[{username:'a'}],total:900,next_cursor:'same'}}));
 const result=await fetchAllInstagramLikes('code');expect(request).toHaveBeenCalledTimes(2);expect(result.fetchStatus.reason).toBe('repeated_cursor');expect(result.fetchStatus.complete).toBe(false);
});
test('page cap cannot silently declare success',async()=>{
 request.mockResolvedValue(page({data:{items:[{username:'a'}],total:2,next_cursor:'next'}}));
 const result=await fetchAllInstagramLikes('code',1);expect(result.fetchStatus.reason).toBe('page_limit');expect(result.fetchStatus.complete).toBe(false);
});
