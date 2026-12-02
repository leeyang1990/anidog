package service

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"

	"github.com/anidog/anidog-go/internal/config"
)

func TestBangumiService_GetTrending_FallbackToDiscover(t *testing.T) {
	var trendingHits atomic.Int32
	nextSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		trendingHits.Add(1)
		w.WriteHeader(http.StatusForbidden)
	}))
	defer nextSrv.Close()

	var discoverHits atomic.Int32
	apiSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/v0/search/subjects" {
			discoverHits.Add(1)
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"total":42,"data":[{"id":101,"name":"Test Anime","name_cn":"测试番剧","images":{"large":"https://example.com/a.jpg"},"rating":{"score":8.5},"date":"2026-04-01","eps":12,"type":2}]}`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer apiSrv.Close()

	svc := NewBangumiService(&config.Config{BangumiAPIURL: apiSrv.URL}, apiSrv.Client())
	svc.trendingBaseURL = nextSrv.URL

	items, total, err := svc.GetTrending(context.Background(), 24, 0)
	if err != nil {
		t.Fatalf("GetTrending returned unexpected error: %v", err)
	}
	if total != 42 || len(items) != 1 || items[0].ID != 101 || items[0].NameCN != "测试番剧" {
		t.Fatalf("unexpected fallback result: total=%d items=%+v", total, items)
	}
	if trendingHits.Load() != 1 || discoverHits.Load() != 1 {
		t.Fatalf("unexpected hit counts: trending=%d discover=%d", trendingHits.Load(), discoverHits.Load())
	}

	// Second call should hit cache without hitting upstream again.
	items2, total2, err := svc.GetTrending(context.Background(), 24, 0)
	if err != nil || total2 != 42 || len(items2) != 1 {
		t.Fatalf("cached GetTrending failed: total=%d len=%d err=%v", total2, len(items2), err)
	}
	if trendingHits.Load() != 1 || discoverHits.Load() != 1 {
		t.Fatalf("expected cache hit, got trending=%d discover=%d", trendingHits.Load(), discoverHits.Load())
	}
}

func TestBangumiService_GetTrending_FallbackToCalendar(t *testing.T) {
	nextSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"total":0,"data":[]}`))
	}))
	defer nextSrv.Close()

	apiSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v0/search/subjects":
			w.WriteHeader(http.StatusBadGateway)
		case "/calendar":
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`[
				{"weekday":{"id":1,"cn":"星期一"},"items":[{"id":201,"name":"Cal Anime","name_cn":"日历番剧","images":{"common":"https://example.com/cal.jpg"},"rating":{"score":7.9},"air_date":"2026-10-01","eps_count":12},{"id":201,"name":"Cal Anime","name_cn":"日历番剧"}]},
				{"weekday":{"id":2,"cn":"星期二"},"items":[]},
				{"weekday":{"id":3,"cn":"星期三"},"items":[]},
				{"weekday":{"id":4,"cn":"星期四"},"items":[]},
				{"weekday":{"id":5,"cn":"星期五"},"items":[]},
				{"weekday":{"id":6,"cn":"星期六"},"items":[]},
				{"weekday":{"id":7,"cn":"星期日"},"items":[]}
			]`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer apiSrv.Close()

	svc := NewBangumiService(&config.Config{BangumiAPIURL: apiSrv.URL}, apiSrv.Client())
	svc.trendingBaseURL = nextSrv.URL

	items, total, err := svc.GetTrending(context.Background(), 24, 0)
	if err != nil {
		t.Fatalf("GetTrending calendar fallback returned error: %v", err)
	}
	if total != 1 || len(items) != 1 || items[0].ID != 201 {
		t.Fatalf("unexpected calendar fallback result: total=%d items=%+v", total, items)
	}
}
