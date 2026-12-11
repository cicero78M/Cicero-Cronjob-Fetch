import {jest,test,expect} from '@jest/globals';
const query=jest.fn().mockResolvedValue({rows:[]});
const likes=['real'];likes.fetchStatus={shortcode:'post',total:900,fetched:1,complete:false};
const upsert=jest.fn().mockResolvedValue();
jest.unstable_mockModule('../src/db/index.js',()=>({query}));
jest.unstable_mockModule('../src/service/instagramApi.js',()=>({fetchAllInstagramLikes:jest.fn().mockResolvedValue(likes)}));
jest.unstable_mockModule('../src/model/userModel.js',()=>({getAllExceptionUsers:jest.fn().mockResolvedValue([{insta:'except'}])}));
jest.unstable_mockModule('../src/model/instaLikeModel.js',()=>({upsertInstaLike:upsert,saveLikeSnapshotAudit:jest.fn().mockResolvedValue()}));
jest.unstable_mockModule('../src/middleware/debugHandler.js',()=>({sendDebug:jest.fn()}));
const {handleFetchLikesInstagram}=await import('../src/handler/fetchengagement/fetchLikesInstagram.js');
test('persists reported total separately, preserves exceptions and propagates partial',async()=>{
 query.mockResolvedValueOnce({rows:[{shortcode:'post'}]});
 const result=await handleFetchLikesInstagram(null,null,'CLIENT');
 expect(query).toHaveBeenCalledWith('UPDATE insta_post SET like_count = $2 WHERE shortcode = $1',['post',900]);
 expect(upsert).toHaveBeenCalledWith('post',['real','except']);
 expect(result).toMatchObject({stored:1,failed:0,partial:1});
});
