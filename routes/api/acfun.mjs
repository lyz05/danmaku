import urlmodule from "url";
import axios from "axios";
import BaseSource from "./base.mjs";

export default class AcFunSource extends BaseSource {
    constructor() {
        super();
        this.name = "AcFun";
        this.domain = "www.acfun.cn";
        this.example_urls = [
            "https://www.acfun.cn/v/ac49116464",
            "https://www.acfun.cn/bangumi/aa5022161",
            "https://www.acfun.cn/bangumi/aa6000617_36123_2129610",
        ];
    }

    async resolve(url) {
        const api_danmaku = "https://www.acfun.cn/rest/pc-direct/new-danmaku/pollByPosition";
        let resourceId;
        let durationMillis;
        // 普通投稿
        if (url.indexOf("/v/") !== -1) {
            const res = await axios.get(url);
            const match = res.data.match(/window\.pageInfo = window\.videoInfo = (.*?);\r?\n/);
            if (match && match[1] !== undefined) {
                const info = JSON.parse(match[1]);
                resourceId = info.currentVideoId;
                durationMillis = info.currentVideoInfo.durationMillis;
                this.title = info.title;
            } else {
                this.error_msg = "未找到对应的普通投稿视频信息！";
            }
        } // 番剧
        else if (url.indexOf("/bangumi/") !== -1) {
            const res = await axios.get(url);
            const match = res.data.match(/window\.pageInfo = window\.bangumiData = (.*?);\r?\n/);
            if (match && match[1] !== undefined) {
                const info = JSON.parse(match[1]);
                resourceId = info.videoId;
                durationMillis = info.currentVideoInfo.durationMillis;
                this.title = info.bangumiTitle + " " + info.episodeName;
            } else {
                this.error_msg = "未找到对应的番剧视频信息！";
            }
        }  else {
            this.error_msg = "不支持的A站视频网址，仅支持普通视频(ac)、番剧(aa)";
        }

        if (!resourceId) {
            return [];
        }

        console.log("resourceId:", resourceId, "durationMillis:", durationMillis);

        let promises = [];
        for (let i = 0, end = Math.floor(durationMillis / 30000); i <= end; i++) { // 每30秒一份
            const params = {
                resourceId: resourceId,
                enableAdvanced: false, // 排除掉高级弹幕
                positionFromInclude: i * 30000,
                positionToExclude: (i + 1) * 30000
            };
            promises.push(axios({
                method: "post",
                url: api_danmaku,
                params: params,
                responseType: "json"
            }));
        }
        return promises;
    }

    async parse(datas) {
        let contents = [];
        for (const data of datas) {
            for (const item of data.danmakus) {
                const content = JSON.parse(JSON.stringify(this.content_template));
                content.timepoint = item.position / 1000;
                content.color = item.color;
                content.content = item.body;
                content.ct = item.mode; // 1、4、5 表示的弹幕类型与B站是一致的
                contents.push(content);
            }
        }
        return contents;
    }

}
