import {jest,test,expect,beforeEach} from '@jest/globals';
const query=jest.fn(),fetchComments=jest.fn(),save=jest.fn();
jest.unstable_mockModule('../src/db/index.js',()=>({query}));
jest.unstable_mockModule('../src/middleware/debugHandler.js',()=>({sendDebug:jest.fn()}));
jest.unstable_mockModule('../src/service/instaRapidService.js',()=>({fetchInstagramCommentsForAttendance:fetchComments}));
jest.unstable_mockModule('../src/model/instaCommentModel.js',()=>({saveInstagramCommentEvidence:save}));
const {handleFetchKomentarInstagram}=await import('../src/handler/fetchengagement/fetchCommentInstagram.js');
beforeEach(()=>{query.mockReset();fetchComments.mockReset();save.mockReset();});
test('fetches canonical-date/junction-scoped posts and checkpoints comment evidence',async()=>{
 query.mockResolvedValue({rows:[{shortcode:'post'}]});const status={mainPages:2,errors:[],complete:false};
 fetchComments.mockImplementation(async(sc,options)=>{await options.onBatch([{id:'1',user:{username:'comment_only'}}],status);return {status};});
 const r=await handleFetchKomentarInstagram(null,null,'CLIENT',{date:'2026-12-11'});
 expect(query.mock.calls[0][0]).toContain('original_created_at');expect(query.mock.calls[0][0]).toContain('insta_post_clients');expect(query.mock.calls[0][1]).toEqual(['CLIENT','2026-12-11']);
 expect(save).toHaveBeenCalledWith('post',expect.any(Array),status);expect(r).toMatchObject({stored:1,partial:1,failed:0});
});
test('initial API failure is marked failed, not successful attendance fetch',async()=>{query.mockResolvedValue({rows:[{shortcode:'p'}]});fetchComments.mockResolvedValue({status:{mainPages:0,errors:['HTTP429'],complete:false}});expect(await handleFetchKomentarInstagram(null,null,'CLIENT')).toMatchObject({failed:1,stored:0,partial:1});});
test('no assigned posts does not invoke external API',async()=>{query.mockResolvedValue({rows:[]});expect(await handleFetchKomentarInstagram(null,null,'CLIENT')).toMatchObject({stored:0,failed:0});expect(fetchComments).not.toHaveBeenCalled();});
